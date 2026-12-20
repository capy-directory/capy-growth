import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import assert from 'node:assert/strict'
import {
  models,
  clients,
  benchmarks,
  isCompatible,
  defaultSetupPair,
  getCompatibleSetupPairs,
  errors,
} from '../src/lib/data'
import { renderAgents } from '../src/lib/agent-render'
import { siteOrigin, apiOrigin, canonical, safeJsonLd } from '../src/lib/url-safety'
import { applyListing, applyPricing } from '../src/lib/pricing-sync-core'
import { validateDataset } from '../scripts/validate-data'

test('PR verification is read-only, refresh and deployment are serialized, conflict-safe and alert on failures', () => {
  const workflow = (name: string) => parse(readFileSync('.github/workflows/' + name + '.yml', 'utf8'))
  const ci = workflow('ci-deploy'),
    hourly = workflow('hourly-metrics')
  assert.equal(ci.permissions.contents, 'read')
  assert(Object.hasOwn(ci.on, 'pull_request') && Object.hasOwn(ci.on, 'workflow_call'))
  assert(!JSON.stringify(ci.jobs.check).includes('secrets.'))
  assert.match(ci.jobs.deploy.if, /github.event_name != 'pull_request'/)
  assert.match(ci.jobs.deploy.if, /refs\/heads\/main/)
  assert.equal(hourly.on.schedule[0].cron, '23 * * * *')
  assert.equal(hourly.jobs.refresh.concurrency.group, ci.jobs.deploy.concurrency.group)
  assert.equal(hourly.jobs.refresh.concurrency.queue, 'max')
  assert.equal(ci.jobs.deploy.concurrency.queue, 'max')
  assert.equal(hourly.jobs.refresh.concurrency['cancel-in-progress'], false)
  assert.equal(ci.jobs.deploy.concurrency['cancel-in-progress'], false)
  assert.equal(hourly.jobs.publish.uses, './.github/workflows/ci-deploy.yml')
  assert.match(hourly.jobs.publish.with.revision, /needs.refresh.outputs.revision/)
  assert.match(JSON.stringify(ci.jobs.check), /inputs.revision/)
  assert.match(JSON.stringify(hourly.jobs.refresh), /run-benchmark -- --strict/)
  assert.match(JSON.stringify(hourly.jobs.refresh), /git fetch origin main/)
  assert(hourly.jobs.report)
  assert.match(hourly.jobs.report.if, /always\(\)/)
  assert.match(JSON.stringify(hourly.jobs.report), /PRICING_OUTCOME/)
  assert.match(JSON.stringify(hourly.jobs.report), /BENCHMARK_OUTCOME/)
})

test('matrix enforces protocol and client routing restrictions, archived client only in fixes', () => {
  const pairs = getCompatibleSetupPairs()
  for (const c of clients)
    for (const m of models) {
      assert.equal(
        pairs.some((p) => p.client === c && p.model === m),
        isCompatible(c, m),
      )
    }
  const cursor = clients.find((c) => c.slug === 'cursor')!
  assert(cursor.name.includes('Grok Build'))
  for (const blocked of ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5', 'gemini-4-carbon']) {
    const m = models.find((x) => x.id === blocked)!
    assert.equal(isCompatible(cursor, m), false)
    assert(!pairs.some((p) => p.client.slug === 'cursor' && p.model.id === blocked))
  }
  const def = defaultSetupPair()
  assert(isCompatible(def.client, def.model))
  assert.notEqual(def.client.slug, 'cursor')
  assert(!clients.some((c) => String(c.slug) === 'roo-code'))
  assert(errors.some((e) => e.slug === 'roo-code-archived-migration'))
  assert.equal(models.length, 8)
  assert.equal(clients.length, 6)
  assert.equal(errors.length, 8)
})

test('validateDataset rejects duplicate benchmarks, empty metrics, non-HTTPS client URLs and invalid pending/non-per-call prices', () => {
  validateDataset({ clients, models, errors, benchmarks })

  const badClientUrl = clients.map((c, i) => (i === 0 ? { ...c, sourceUrl: 'http://cursor.com/docs' } : c))
  assert.throws(() => validateDataset({ clients: badClientUrl, models, errors, benchmarks }))

  // Explicit pending_sync fixture (independent of whether repo models are already synced)
  const explicitPendingWithCallPrice = models.map((m, i) =>
    i === 0
      ? {
          ...m,
          capyPricing: {
            pricingStatus: 'pending_sync' as const,
            source: null,
            verifiedAt: null,
            syncedAt: null,
            stale: false,
            currency: 'USD' as const,
            billingMode: 'token' as const,
            comparable: false,
            inputPer1MUsd: null,
            outputPer1MUsd: null,
            pricePerCallUsd: 0.5,
            note: '待同步',
          },
        }
      : m,
  )
  assert.throws(() =>
    validateDataset({ clients, models: explicitPendingWithCallPrice, errors, benchmarks }),
  )

  // Post-sync regression: simulate all synced billing states and verify validateDataset accepts them cleanly
  const syncNow = '2026-12-20T05:00:00Z'
  const syncedPayload = {
    success: true,
    currency: 'USD',
    group_ratio: { default: 0.5 },
    data: models.map((m, idx) =>
      idx === 0
        ? { model_name: m.id, quota_type: 0, model_ratio: 2, completion_ratio: 4, enable_groups: ['default'] }
        : idx === 1
          ? { model_name: m.id, quota_type: 1, model_price: 0.2, enable_groups: ['default'] }
          : idx === 2
            ? { model_name: m.id, quota_type: 0, model_ratio: 1, completion_ratio: 2, billing_mode: 'tiered_expr', enable_groups: ['default'] }
            : { model_name: m.id, quota_type: 0, model_ratio: 1, completion_ratio: 2, billing_plugin_variants: [{ plugin: 'search' }], enable_groups: ['default'] },
    ),
  }
  const syncedConfirmed = applyListing(
    applyPricing(models, syncedPayload, syncNow, { confirmedPublicDefaultGroup: true }),
    { data: models.map((m) => ({ id: m.id })) },
  )
  validateDataset({ clients, models: syncedConfirmed, errors, benchmarks })

  const syncedUnconfirmed = applyPricing(models, syncedPayload, syncNow, {
    confirmedPublicDefaultGroup: false,
  })
  validateDataset({ clients, models: syncedUnconfirmed, errors, benchmarks })

  // Non per_call synced model carrying pricePerCallUsd must be rejected
  const badSyncedTokenCallPrice = syncedConfirmed.map((m, i) =>
    i === 0 ? { ...m, capyPricing: { ...m.capyPricing, pricePerCallUsd: 0.1 } } : m,
  )
  assert.throws(() =>
    validateDataset({ clients, models: badSyncedTokenCallPrice, errors, benchmarks }),
  )

  const planned = models.filter((m) => m.benchmarkEnabled)
  const dupBench = {
    status: 'measured' as const,
    measuredAt: '2026-12-20T01:00:00Z',
    lastAttemptAt: '2026-12-20T01:00:00Z',
    stale: false,
    results: planned.map(() => ({
      model: planned[0].id,
      protocol: planned[0].protocols[0],
      attempted: 1,
      succeeded: 1,
      failed: 0,
      errorCode: null,
      metrics: {
        ttftMs: 100,
        totalMs: 200,
        outputTokens: 5,
        e2eTps: 25,
        genTps: 40,
        estimatedCharsPerSec: 10,
      },
    })),
  }
  assert.throws(() => validateDataset({ clients, models, errors, benchmarks: dupBench }))

  const emptyMetricsBench = {
    status: 'measured' as const,
    measuredAt: '2026-12-20T01:00:00Z',
    lastAttemptAt: '2026-12-20T01:00:00Z',
    stale: false,
    results: planned.map((m) => ({
      model: m.id,
      protocol: m.protocols[0],
      attempted: 1,
      succeeded: 1,
      failed: 0,
      errorCode: null,
      metrics: {} as never,
    })),
  }
  assert.throws(() => validateDataset({ clients, models, errors, benchmarks: emptyMetricsBench }))
})

test('origin and path validation rejects lookalikes, credentials and normalized traversal', () => {
  assert.equal(siteOrigin('https://docs.example.org/'), 'https://docs.example.org')
  for (const raw of [
    'http://api.capy.top',
    'https://user@api.capy.top',
    'https://api.capy.top:8443',
    'https://api.capy.top?',
    'https://api.capy.top#',
    'https://api.capy.top/a/..',
    'https://api.capy.top/\\',
  ])
    assert.throws(() => apiOrigin(raw))
  assert.throws(() => apiOrigin('https://api.capy.top.example.org'))
  for (const v of [
    'https://www.capy.top',
    'https://api.capy.top',
    'http://capy.top',
    'https://capy.top/dir',
    'https://capy.top?test',
    'https://user@a.com',
  ])
    assert.throws(() => siteOrigin(v))
  for (const path of ['//other.example', '/a/../', '/?x', '/#'])
    assert.throws(() => canonical(siteOrigin(), path))
})

test('safe JSON-LD escapes HTML and both line separators and roundtrips', () => {
  const text = '</script><script>&\u2028\u2029'
  const safe = safeJsonLd({ text })
  assert.doesNotMatch(safe, /[<>&\u2028\u2029]/)
  assert.equal(JSON.parse(safe).text, text)
})

test('discovery uses explicit public fields, deterministic links and honest prices', () => {
  const poisoned = models.map((m) => ({
    ...m,
    privateHint: 'PRIVATE_VALUE',
    capyPricing: { ...m.capyPricing, internal: 'PRIVATE_VALUE' },
  }))
  const a = renderAgents(siteOrigin(), poisoned, clients)
  assert.deepEqual(a, renderAgents(siteOrigin(), models, clients))
  assert.equal(Object.keys(a).length, 5)
  assert(!JSON.stringify(a).includes('PRIVATE_VALUE'))
  for (const p of getCompatibleSetupPairs()) assert(a['llms-full.txt'].includes(siteOrigin() + '/token' + p.path))
  assert(!a['llms-full.txt'].includes('/setup/cursor/claude-sonnet-5-5/'))
  assert.equal(JSON.parse(a['.well-known/agent.json']).kind, 'custom-discovery')
  for (const m of JSON.parse(a['pricing.json']).models)
    if (m.capyPricing.pricingStatus === 'pending_sync') assert.equal(m.capyPricing.inputPer1MUsd, null)
})
