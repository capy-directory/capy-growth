import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { clients, models, errors, isCompatible, benchmarks } from '../src/lib/data'
import { protocols, errorCodes } from '../src/lib/types'
import type { Client, Model, Snapshot } from '../src/lib/types'
import { apiOrigin, siteOrigin } from '../src/lib/url-safety'
import { buildConfig } from '../src/lib/config-builder'

export interface Dataset {
  clients: Client[]
  models: Model[]
  errors: typeof errors
  benchmarks: Snapshot
}

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new assert.AssertionError({ message })
}
function unique(list: string[], label: string) {
  check(list.length > 0 && new Set(list).size === list.length, `Duplicate or empty ${label}`)
}
function money(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}
function date(s: string | null): s is string {
  return !!s && Number.isFinite(Date.parse(s))
}
function httpsUrl(raw: string) {
  const url = new URL(raw)
  check(url.protocol === 'https:' && !url.username && !url.password, `Expected clean HTTPS URL: ${raw}`)
}

export function validateDataset(data: Dataset) {
  siteOrigin()
  apiOrigin()
  for (const [label, arr] of [
    ['clients', data.clients],
    ['models', data.models],
    ['errors', data.errors],
  ] as const) {
    unique(
      arr.map((item) => item.slug),
      `${label} slug`,
    )
    for (const item of arr) check(/^[a-z0-9-]+$/.test(item.slug), `Invalid slug: ${item.slug}`)
  }
  unique(
    data.models.map((m) => m.id),
    'model id',
  )
  for (const m of data.models) {
    check(
      m.lifecycle === 'active' && m.requestedModel === m.id && date(m.verifiedAt),
      `Invalid model metadata: ${m.id}`,
    )
    check(
      ['pending_gateway_verification', 'listed', 'live_verified'].includes(m.availability),
      `Invalid availability: ${m.id}`,
    )
    check(
      m.maxOutput > 0 &&
        m.contextWindow >= m.maxOutput &&
        m.capabilities.length > 0 &&
        typeof m.benchmarkEnabled === 'boolean',
      `Invalid model limits: ${m.id}`,
    )
    unique(m.protocols, `protocols for ${m.id}`)
    for (const p of m.protocols) {
      check(protocols.includes(p), `Unknown protocol ${p} for ${m.id}`)
      assert.equal(
        m.requestParamProfile[p],
        p === 'openai-responses'
          ? 'max_output_tokens'
          : p === 'openai-chat' && m.vendor === 'OpenAI'
            ? 'max_completion_tokens'
            : 'max_tokens',
      )
    }
    const o = m.officialPricing,
      c = m.capyPricing
    check(
      o.currency === 'USD' &&
        o.billingMode === 'token' &&
        money(o.inputPer1MUsd) &&
        money(o.outputPer1MUsd) &&
        date(o.verifiedAt),
      `Invalid officialPricing for ${m.id}`,
    )
    httpsUrl(o.sourceUrl)
    check(Boolean(o.tierNote), `Missing tierNote for ${m.id}`)
    check(
      ['pending_sync', 'reference', 'live_synced'].includes(c.pricingStatus) && c.currency === 'USD',
      `Invalid capyPricing status for ${m.id}`,
    )
    check(
      ['token', 'per_call', 'unknown', 'tiered'].includes(c.billingMode) &&
        typeof c.stale === 'boolean',
      `Invalid capyPricing billingMode for ${m.id}`,
    )
    if (c.pricingStatus === 'pending_sync') {
      check(
        !c.comparable &&
          !c.syncedAt &&
          !c.source &&
          !c.verifiedAt &&
          !c.stale &&
          c.inputPer1MUsd === null &&
          c.outputPer1MUsd === null &&
          (c.pricePerCallUsd === undefined || c.pricePerCallUsd === null),
        `Invalid pending_sync pricing fields for ${m.id}`,
      )
    }
    if (c.pricingStatus === 'live_synced') {
      check(
        date(c.syncedAt) && date(c.verifiedAt) && c.source === '/api/pricing',
        `Invalid live_synced pricing fields for ${m.id}`,
      )
    }
    if (c.comparable) {
      check(
        c.billingMode === 'token' &&
          money(c.inputPer1MUsd) &&
          money(c.outputPer1MUsd) &&
          (c.pricePerCallUsd === undefined || c.pricePerCallUsd === null),
        `Invalid comparable pricing fields for ${m.id}`,
      )
    } else {
      check(
        c.inputPer1MUsd === null && c.outputPer1MUsd === null,
        `Non-comparable model must have null token prices: ${m.id}`,
      )
    }
    if (c.billingMode === 'per_call') {
      check(!c.comparable, `per_call model cannot be comparable: ${m.id}`)
      check(
        c.pricePerCallUsd === undefined || c.pricePerCallUsd === null || money(c.pricePerCallUsd),
        `Invalid pricePerCallUsd for ${m.id}`,
      )
    } else {
      check(
        c.pricePerCallUsd === undefined || c.pricePerCallUsd === null,
        `Non per_call model must not carry pricePerCallUsd: ${m.id}`,
      )
    }
  }
  const pairs = data.clients.flatMap((client) =>
    data.models
      .filter((m) => isCompatible(client, m))
      .map((model) => ({ client, model, path: `/setup/${client.slug}/${model.slug}/` })),
  )
  unique(
    pairs.map((p) => p.path),
    'setup path',
  )
  for (const c of data.clients) {
    httpsUrl(c.sourceUrl)
    check(
      ['docs_verified', 'live_verified'].includes(c.verificationStatus) &&
        c.steps.length > 0 &&
        Boolean(c.scope) &&
        Boolean(c.troubleshooting) &&
        date(c.verifiedAt),
      `Invalid client metadata: ${c.slug}`,
    )
    if (c.excludedVendors) check(Array.isArray(c.excludedVendors), `Invalid excludedVendors: ${c.slug}`)
    check(
      data.errors.some((e) => e.slug === c.fix) && pairs.some((p) => p.client === c),
      `Invalid client links/pairs: ${c.slug}`,
    )
  }
  for (const { client, model } of pairs) buildConfig(client, model)
  for (const e of data.errors) {
    httpsUrl(e.sourceUrl)
    check(
      e.steps.length > 0 && pairs.some((p) => p.client.slug === e.client && p.model.id === e.model),
      `Invalid error entry: ${e.slug}`,
    )
    check(
      !/绕过地区限制|保证解封|永不封号/.test(JSON.stringify(e)),
      `Non-compliant wording in ${e.slug}`,
    )
  }

  const b = data.benchmarks
  const plannedIds = new Set(data.models.filter((m) => m.benchmarkEnabled).map((m) => m.id))
  const seenModels = new Set<string>()
  for (const r of b.results) {
    check(plannedIds.has(r.model), `Unplanned benchmark model: ${r.model}`)
    check(!seenModels.has(r.model), `Duplicate benchmark result: ${r.model}`)
    seenModels.add(r.model)
    check(
      data.models.some((m) => m.id === r.model && m.protocols.includes(r.protocol)),
      `Invalid benchmark protocol for ${r.model}`,
    )
    check(
      Number.isInteger(r.attempted) &&
        Number.isInteger(r.succeeded) &&
        Number.isInteger(r.failed) &&
        r.attempted > 0 &&
        r.succeeded >= 0 &&
        r.failed >= 0 &&
        r.attempted === r.succeeded + r.failed,
      `Invalid benchmark counts for ${r.model}`,
    )
    check(
      r.failed ? errorCodes.includes(r.errorCode!) : r.errorCode === null,
      `Invalid benchmark errorCode for ${r.model}`,
    )
    if (r.succeeded > 0) {
      check(!!r.metrics && typeof r.metrics === 'object', `Missing metrics for ${r.model}`)
      const m = r.metrics
      check(
        money(m.ttftMs) && money(m.totalMs) && m.totalMs >= m.ttftMs,
        `Invalid timing metrics for ${r.model}`,
      )
      check(
        m.outputTokens === null || (Number.isInteger(m.outputTokens) && m.outputTokens >= 0),
        `Invalid outputTokens for ${r.model}`,
      )
      check(m.e2eTps === null || money(m.e2eTps), `Invalid e2eTps for ${r.model}`)
      check(m.genTps === null || money(m.genTps), `Invalid genTps for ${r.model}`)
      check(
        m.estimatedCharsPerSec === null || money(m.estimatedCharsPerSec),
        `Invalid estimatedCharsPerSec for ${r.model}`,
      )
    } else {
      check(r.metrics === null, `Failed benchmark must have null metrics: ${r.model}`)
    }
  }
  if (b.results.length > 0) {
    assert.deepEqual(seenModels, plannedIds, 'Benchmark results must cover exact planned models')
  }
  const n = b.results.filter((r) => r.succeeded > 0).length
  assert.equal(
    b.status,
    n === 0 ? 'unmeasured' : n === plannedIds.size ? 'measured' : 'partial',
  )
  if (n > 0) {
    check(date(b.measuredAt) && date(b.lastAttemptAt), 'Missing benchmark timestamps')
    check(Date.parse(b.lastAttemptAt) >= Date.parse(b.measuredAt), 'lastAttemptAt precedes measuredAt')
  } else {
    check(b.measuredAt === null && !b.stale, 'unmeasured snapshot cannot be stale or have measuredAt')
    if (b.lastAttemptAt !== null) check(date(b.lastAttemptAt), 'Invalid lastAttemptAt')
  }
  return { setups: pairs.length, fixes: data.errors.length, status: b.status }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const summary = validateDataset({ clients, models, errors, benchmarks })
  console.log(`${summary.setups} setups, ${summary.fixes} fixes, ${summary.status}`)
}
