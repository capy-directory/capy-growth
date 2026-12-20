import {
  budgetLabels,
  channelLabels,
  validateInquiry,
  validateTrackPayload,
  type ValidatedInquiry,
} from '../lib/inquiry-core'

export interface KvNamespaceLike {
  get(key: string): Promise<string | null>
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>
  list(options?: { prefix?: string; limit?: number }): Promise<{ keys: Array<{ name: string }> }>
}

export interface AssetsBindingLike {
  fetch(request: Request): Promise<Response>
}

export interface WorkerEnv {
  ASSETS: AssetsBindingLike
  CAPY_GROWTH_KV?: KvNamespaceLike
  INQUIRY_WEBHOOK_URL?: string
  METRICS_ADMIN_TOKEN?: string
}

const ALLOWED_ORIGINS = new Set([
  'https://capy.top',
  'https://docs.capy.top',
  'https://capy-growth.pages.dev',
])

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  if (ALLOWED_ORIGINS.has(origin)) return true
  const reqOrigin = new URL(request.url).origin
  return origin === reqOrigin && origin.startsWith('https://')
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function incrementCounter(kv: KvNamespaceLike | undefined, key: string, ttlSeconds: number) {
  if (!kv) return
  const cur = Number.parseInt((await kv.get(key)) ?? '0', 10)
  const next = Number.isFinite(cur) && cur >= 0 ? cur + 1 : 1
  await kv.put(key, String(next), { expirationTtl: ttlSeconds })
}

async function notifyWebhook(
  webhookUrl: string | undefined,
  ticketId: string,
  lead: ValidatedInquiry,
  createdAt: string,
  send = fetch,
) {
  if (!webhookUrl || !webhookUrl.startsWith('https://')) return
  const summary = [
    `[卡皮词元新询盘] ${ticketId}`,
    `意图: ${lead.intent} | 预算: ${budgetLabels[lead.monthlyBudget]}`,
    `联系(${channelLabels[lead.contactChannel]}): ${lead.contactValue}`,
    `来源页: ${lead.sourcePath}`,
    lead.useCase ? `需求: ${lead.useCase}` : '',
    `时间: ${createdAt}`,
  ]
    .filter(Boolean)
    .join('\n')
  try {
    await send(webhookUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        msg_type: 'text',
        content: { text: summary },
        text: summary,
        ticketId,
        lead,
        createdAt,
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    })
  } catch {
    // Non-blocking alert: KV record is already persisted.
  }
}

export async function handleRequest(
  request: Request,
  env: WorkerEnv,
  send = fetch,
): Promise<Response> {
  const url = new URL(request.url)
  const pathname = url.pathname.startsWith('/token/api/')
    ? url.pathname.slice('/token'.length)
    : url.pathname

  // Permanently consolidate legacy docs.capy.top traffic to https://capy.top/token/*
  if (url.hostname === 'docs.capy.top' && !pathname.startsWith('/api/')) {
    const cleanPath = url.pathname.startsWith('/token/')
      ? url.pathname
      : `/token${url.pathname === '/' ? '/' : url.pathname}`
    return Response.redirect(`https://capy.top${cleanPath}`, 301)
  }

  if (pathname === '/api/health' && request.method === 'GET') {
    return json({
      ok: true,
      service: 'capy-token',
      hasKv: Boolean(env.CAPY_GROWTH_KV),
      hasWebhook: Boolean(env.INQUIRY_WEBHOOK_URL),
    })
  }

  if (pathname === '/api/inquiry') {
    if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405)
    if (!isAllowedOrigin(request)) return json({ ok: false, error: 'Forbidden origin' }, 403)
    const ct = request.headers.get('content-type') ?? ''
    if (!/^application\/json\b/i.test(ct)) {
      return json({ ok: false, error: 'Expected application/json' }, 415)
    }
    const rawText = await request.text()
    if (rawText.length > 4096) return json({ ok: false, error: 'Payload too large' }, 413)
    let parsed: unknown
    try {
      parsed = JSON.parse(rawText)
    } catch {
      return json({ ok: false, error: 'Invalid JSON' }, 400)
    }
    const checked = validateInquiry(parsed)
    if (!checked.ok) return json({ ok: false, error: checked.error }, 400)
    if (checked.honeypot) {
      return json({ ok: true, ticketId: 'CAPY-OK', stored: false, message: '已收到。' }, 201)
    }

    const now = new Date()
    const day = now.toISOString().slice(0, 10)
    const hourBucket = now.toISOString().slice(0, 13)
    if (env.CAPY_GROWTH_KV) {
      const ip =
        request.headers.get('x-real-client-ip') ?? request.headers.get('cf-connecting-ip') ?? 'unknown'
      const ipHash = (await sha256Hex(ip + ':' + hourBucket)).slice(0, 16)
      const rlKey = `rl:inq:${hourBucket}:${ipHash}`
      const used = Number.parseInt((await env.CAPY_GROWTH_KV.get(rlKey)) ?? '0', 10)
      if (used >= 5) {
        return json({ ok: false, error: '提交过于频繁，请稍后再试' }, 429)
      }
      await env.CAPY_GROWTH_KV.put(rlKey, String(used + 1), { expirationTtl: 7200 })
    }

    const rand = (await sha256Hex(`${now.getTime()}:${Math.random()}:${checked.data.sourcePath}`)).slice(
      0,
      8,
    )
    const ticketId = `CAPY-${day.replaceAll('-', '')}-${rand.toUpperCase()}`
    const createdAt = now.toISOString()
    if (env.CAPY_GROWTH_KV) {
      await env.CAPY_GROWTH_KV.put(
        `inquiry:${day}:${ticketId}`,
        JSON.stringify({ ticketId, createdAt, ...checked.data }),
        { expirationTtl: 60 * 60 * 24 * 90 },
      )
      await incrementCounter(env.CAPY_GROWTH_KV, `funnel:${day}:total:submit_inquiry`, 60 * 60 * 24 * 90)
    }
    await notifyWebhook(env.INQUIRY_WEBHOOK_URL, ticketId, checked.data, createdAt, send)
    return json(
      {
        ok: true,
        ticketId,
        stored: Boolean(env.CAPY_GROWTH_KV),
        message: '已收到您的咨询，我们会尽快通过所留方式与您联系。',
      },
      201,
    )
  }

  if (pathname === '/api/track') {
    if (request.method !== 'POST') return new Response(null, { status: 405 })
    if (!isAllowedOrigin(request)) return new Response(null, { status: 403 })
    const rawText = await request.text()
    if (rawText.length > 512) return new Response(null, { status: 413 })
    let parsed: unknown
    try {
      parsed = JSON.parse(rawText)
    } catch {
      return new Response(null, { status: 400 })
    }
    const checked = validateTrackPayload(parsed)
    if (!checked.ok) return new Response(null, { status: 400 })
    const day = new Date().toISOString().slice(0, 10)
    const ttl = 60 * 60 * 24 * 90
    await incrementCounter(env.CAPY_GROWTH_KV, `funnel:${day}:total:${checked.event}`, ttl)
    await incrementCounter(env.CAPY_GROWTH_KV, `funnel:${day}:path:${checked.event}:${checked.path}`, ttl)
    return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })
  }

  if (pathname === '/api/metrics' && request.method === 'GET') {
    const token = env.METRICS_ADMIN_TOKEN
    const auth = request.headers.get('authorization') ?? ''
    const supplied = auth.startsWith('Bearer ') ? auth.slice(7) : ''
    if (!token || !supplied || !constantTimeEqual(supplied, token)) {
      return new Response('Not Found', { status: 404 })
    }
    if (!env.CAPY_GROWTH_KV) return json({ ok: true, inquiries: [], funnel: {} })
    const inqList = await env.CAPY_GROWTH_KV.list({ prefix: 'inquiry:', limit: 50 })
    const inquiries = []
    for (const k of inqList.keys) {
      const raw = await env.CAPY_GROWTH_KV.get(k.name)
      if (raw) inquiries.push(JSON.parse(raw))
    }
    const funnelList = await env.CAPY_GROWTH_KV.list({ prefix: 'funnel:', limit: 100 })
    const funnel: Record<string, number> = {}
    for (const k of funnelList.keys) {
      const raw = await env.CAPY_GROWTH_KV.get(k.name)
      if (raw) funnel[k.name] = Number.parseInt(raw, 10) || 0
    }
    return json({ ok: true, count: inquiries.length, inquiries, funnel })
  }

  // Strip /token prefix if served directly on pages.dev with subpath URLs
  if (url.pathname === '/token' || url.pathname.startsWith('/token/')) {
    const stripped = url.pathname.slice('/token'.length) || '/'
    const rewritten = new URL(stripped + url.search, url.origin)
    return env.ASSETS.fetch(new Request(rewritten.toString(), request))
  }

  return env.ASSETS.fetch(request)
}

export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleRequest(request, env)
  },
}
