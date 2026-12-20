import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateInquiry, validateTrackPayload } from '../src/lib/inquiry-core'
import { handleRequest, type KvNamespaceLike, type WorkerEnv } from '../src/worker/index'
import {
  PROVIDER_SOURCES,
  computeNextHotSnapshot,
  parseStatuspageSummary,
  type HotEventSnapshot,
} from '../src/lib/hot-events-core'
import { buildIndexNowPayload, INDEXNOW_KEY } from '../scripts/submit-indexnow'
import { renderCampaignPack } from '../scripts/generate-content-pack'
import { buildProbeSpec, parseArgs, runOnce } from '../packages/capy-bench/bin/capy-bench.mjs'

function makeKv(): KvNamespaceLike & { store: Map<string, string> } {
  const store = new Map<string, string>()
  return {
    store,
    async get(key) {
      return store.get(key) ?? null
    },
    async put(key, value) {
      store.set(key, value)
    },
    async list(opts) {
      const prefix = opts?.prefix ?? ''
      const keys = Array.from(store.keys())
        .filter((k) => k.startsWith(prefix))
        .slice(0, opts?.limit ?? 100)
        .map((name) => ({ name }))
      return { keys }
    },
  }
}

test('inquiry validation accepts clean leads, catches honeypot and rejects pasted API keys', () => {
  const ok = validateInquiry({
    contactChannel: 'wechat',
    contactValue: 'capy_founder_01',
    monthlyBudget: '500_2000',
    intent: 'enterprise',
    useCase: 'Claude Code 团队 10 人并发需求',
    sourcePath: '/enterprise/',
  })
  assert.equal(ok.ok, true)
  assert.equal(ok.honeypot, false)

  const bot = validateInquiry({
    contactChannel: 'email',
    contactValue: 'bot@example.com',
    monthlyBudget: 'over_2000',
    intent: 'enterprise',
    website: 'https://spam.example',
  })
  assert.equal(bot.ok, true)
  assert.equal(bot.honeypot, true)

  const badSecret = validateInquiry({
    contactChannel: 'wechat',
    contactValue: 'sk-' + 'a'.repeat(24),
    monthlyBudget: '100_500',
    intent: 'trial',
  })
  assert.equal(badSecret.ok, false)

  const badEmail = validateInquiry({
    contactChannel: 'email',
    contactValue: 'not-an-email',
    monthlyBudget: '100_500',
    intent: 'trial',
  })
  assert.equal(badEmail.ok, false)

  assert.equal(validateTrackPayload({ event: 'click_register', path: '/pricing/', tag: 'hero' }).ok, true)
  assert.equal(validateTrackPayload({ event: 'unknown_event', path: '/' }).ok, false)
})

test('worker persists inquiries to KV, enforces origin/rate-limit, notifies webhook and gates metrics', async () => {
  const kv = makeKv()
  const webhooks: string[] = []
  const adminTok = 'adm-' + 'test'.repeat(4)
  const env: WorkerEnv = {
    ASSETS: { fetch: async () => new Response('static-ok', { status: 200 }) },
    CAPY_GROWTH_KV: kv,
    INQUIRY_WEBHOOK_URL: 'https://hooks.example.com/notify',
    METRICS_ADMIN_TOKEN: adminTok,
  }
  const fakeFetch = (async (url: string | URL) => {
    webhooks.push(String(url))
    return new Response('ok', { status: 200 })
  }) as typeof fetch

  // Health endpoint (supports both /api/health and /token/api/health)
  const health = await handleRequest(new Request('https://capy.top/token/api/health'), env, fakeFetch)
  assert.equal(health.status, 200)
  assert.equal((await health.json()).hasKv, true)

  // Legacy docs.capy.top cleanly 301 redirects to https://capy.top/token/*
  const legacyRedirect = await handleRequest(new Request('https://docs.capy.top/pricing/'), env, fakeFetch)
  assert.equal(legacyRedirect.status, 301)
  assert.equal(legacyRedirect.headers.get('location'), 'https://capy.top/token/pricing/')

  // Cross-origin inquiry rejected
  const crossOrigin = await handleRequest(
    new Request('https://capy.top/token/api/inquiry', {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
      body: JSON.stringify({
        contactChannel: 'wechat',
        contactValue: 'dev123',
        monthlyBudget: '500_2000',
        intent: 'enterprise',
      }),
    }),
    env,
    fakeFetch,
  )
  assert.equal(crossOrigin.status, 403)

  // Valid inquiry persists to KV and fires webhook
  const makeInquiryReq = () =>
    new Request('https://capy.top/token/api/inquiry', {
      method: 'POST',
      headers: {
        origin: 'https://capy.top',
        'content-type': 'application/json',
        'cf-connecting-ip': '203.0.113.9',
      },
      body: JSON.stringify({
        contactChannel: 'email',
        contactValue: 'cto@ai-startup.example',
        monthlyBudget: 'over_2000',
        intent: 'enterprise',
        useCase: 'Codex + Claude Code 20 seats',
        sourcePath: '/token/enterprise/',
      }),
    })

  const created = await handleRequest(makeInquiryReq(), env, fakeFetch)
  assert.equal(created.status, 201)
  const body = (await created.json()) as { ok: boolean; ticketId: string; stored: boolean }
  assert.equal(body.ok, true)
  assert.equal(body.stored, true)
  assert.match(body.ticketId, /^CAPY-\d{8}-[A-F0-9]{8}$/)
  assert.equal(webhooks.length, 1)

  // Rate limit triggers on 6th submission from same IP in same hour
  for (let i = 0; i < 4; i++) {
    const r = await handleRequest(makeInquiryReq(), env, fakeFetch)
    assert.equal(r.status, 201)
  }
  const limited = await handleRequest(makeInquiryReq(), env, fakeFetch)
  assert.equal(limited.status, 429)

  // Metrics endpoint returns 404 without token, 200 with exact Bearer token
  const noAuth = await handleRequest(new Request('https://docs.capy.top/api/metrics'), env, fakeFetch)
  assert.equal(noAuth.status, 404)
  const authed = await handleRequest(
    new Request('https://docs.capy.top/api/metrics', {
      headers: { authorization: 'Bearer ' + adminTok },
    }),
    env,
    fakeFetch,
  )
  assert.equal(authed.status, 200)
  const metricsData = (await authed.json()) as { count: number }
  assert.equal(metricsData.count, 5)

  // Track endpoint increments KV counter
  const tracked = await handleRequest(
    new Request('https://docs.capy.top/api/track', {
      method: 'POST',
      headers: { origin: 'https://docs.capy.top', 'content-type': 'application/json' },
      body: JSON.stringify({ event: 'click_register', path: '/pricing/' }),
    }),
    env,
    fakeFetch,
  )
  assert.equal(tracked.status, 204)

  // Non-API path falls back to ASSETS
  const page = await handleRequest(new Request('https://capy.top/token/setup/'), env, fakeFetch)
  assert.equal(await page.text(), 'static-ok')
})

test('hot-event monitor detects incidents and trips anti-idle circuit breaker', () => {
  const item = parseStatuspageSummary(PROVIDER_SOURCES[0], {
    status: { indicator: 'major', description: 'Elevated API 429 errors' },
    incidents: [{ name: 'API latency degradation' }],
  })
  assert.equal(item.alertRecommended, true)
  assert.equal(item.activeIncidentCount, 1)

  const prev: HotEventSnapshot = {
    schemaVersion: '1.0',
    checkedAt: '2026-12-20T00:00:00Z',
    consecutiveNoChangeRuns: 11,
    consecutiveFailureRuns: 0,
    pausedByCircuitBreaker: false,
    activeAlerts: 1,
    events: [item],
  }
  const tripped = computeNextHotSnapshot([item], prev, '2026-12-20T01:00:00Z')
  assert.equal(tripped.consecutiveNoChangeRuns, 12)
  assert.equal(tripped.pausedByCircuitBreaker, true)
})

test('IndexNow payload and multi-platform campaign pack include new conversion pages', () => {
  const indexNow = buildIndexNowPayload('https://capy.top')
  assert.equal(indexNow.key, INDEXNOW_KEY)
  assert.equal(indexNow.keyLocation, `https://capy.top/token/${INDEXNOW_KEY}.txt`)
  assert(indexNow.urlList.includes('https://capy.top/token/enterprise/'))
  assert(indexNow.urlList.includes('https://capy.top/token/aff/'))

  const pack = renderCampaignPack('https://capy.top/token')
  assert.equal(Object.keys(pack).length, 4)
  assert(pack['v2ex-linuxdo.md'].includes('https://capy.top/token/enterprise/'))
})

test('capy-bench CLI parses args, builds protocol specs and measures streaming SSE', async () => {
  const opts = parseArgs(['--protocol', 'openai-responses', '--model', 'gpt-6.2-sol', '--dry-run'])
  assert.equal(opts.dryRun, true)
  assert.equal(buildProbeSpec(opts).url, 'https://api.capy.top/v1/responses')

  const chatOpts = parseArgs(['--protocol', 'openai-chat', '--model', 'gpt-6-luna'])
  const sse =
    'data: {"choices":[{"delta":{"content":"OK"}}]}\n\n' +
    'data: {"choices":[{"delta":{"content":" done"}}],"usage":{"completion_tokens":4}}\n\n' +
    'data: [DONE]\n\n'
  const res = await runOnce(
    chatOpts,
    'placeholder',
    (async () => new Response(sse, { headers: { 'content-type': 'text/event-stream' } })) as typeof fetch,
  )
  assert.equal(res.outputTokens, 4)
  assert(res.ttftMs >= 0 && res.totalMs >= res.ttftMs)
})
