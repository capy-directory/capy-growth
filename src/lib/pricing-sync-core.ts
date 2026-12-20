import type { BillingMode, CapyPrice, Model } from './types'

export interface PricingSyncOptions {
  confirmedUsd?: boolean
  confirmedPublicDefaultGroup?: boolean
}

function requireData(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid pricing or model data')
}
function record(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x)
}
function amount(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e9
}
function hasNonEmptyValue(v: unknown): boolean {
  if (v === undefined || v === null) return false
  if (typeof v === 'string') return v.trim().length > 0
  if (Array.isArray(v)) return v.length > 0
  if (typeof v === 'object') return Object.keys(v).length > 0
  return true
}
function rows(payload: unknown) {
  requireData(
    record(payload) && payload.success !== false && Array.isArray(payload.data) && payload.data.length,
  )
  return payload.data as unknown[]
}
function resolveBillingMode(row: Record<string, unknown>): BillingMode {
  const hasExpr = hasNonEmptyValue(row.billing_expr) || hasNonEmptyValue(row.pricing_expr)
  const hasTiers =
    hasNonEmptyValue(row.tiers) ||
    hasNonEmptyValue(row.tier_ratios) ||
    hasNonEmptyValue(row.tiered_pricing)
  const hasPlugin =
    hasNonEmptyValue(row.billing_plugin_variants) ||
    hasNonEmptyValue(row.plugin_pricing) ||
    hasNonEmptyValue(row.billing_plugins) ||
    hasNonEmptyValue(row.plugin_variants) ||
    hasNonEmptyValue(row.differential_pricing)
  if (hasPlugin) return 'unknown'
  const rawMode = row.billing_mode

  if (rawMode !== undefined && rawMode !== null && rawMode !== '') {
    if (typeof rawMode !== 'string') return 'unknown'
    const normalized = rawMode.trim().toLowerCase()
    if (normalized === 'tiered' || normalized === 'tiered_expr' || normalized === 'tier') return 'tiered'
    if (normalized === 'standard' || normalized === 'token' || normalized === 'ratio') {
      if (hasTiers || hasExpr) return 'tiered'
      return row.quota_type === 0 ? 'token' : 'unknown'
    }
    if (normalized === 'per_call' || normalized === 'fixed') {
      if (hasExpr || hasTiers) return 'unknown'
      return row.quota_type === 1 ? 'per_call' : 'unknown'
    }
    return 'unknown'
  }

  if (hasTiers || hasExpr) return 'tiered'
  if (row.quota_type === 0) return 'token'
  if (row.quota_type === 1) return 'per_call'
  return 'unknown'
}
function resolveUsdQuotaConfirmed(
  payload: Record<string, unknown>,
  row: Record<string, unknown>,
  confirmedUsd: boolean,
): boolean {
  const topCurrency = payload.currency
  const rowCurrency = row.currency
  if (topCurrency !== undefined && topCurrency !== null && typeof topCurrency !== 'string') return false
  if (rowCurrency !== undefined && rowCurrency !== null && typeof rowCurrency !== 'string') return false
  if (topCurrency && rowCurrency && topCurrency !== rowCurrency) return false
  const effectiveCurrency = rowCurrency ?? topCurrency

  const topQuota = payload.quota_per_unit
  const rowQuota = row.quota_per_unit
  if (topQuota !== undefined && topQuota !== null && topQuota !== 500000) return false
  if (rowQuota !== undefined && rowQuota !== null && rowQuota !== 500000) return false
  if (topQuota !== undefined && rowQuota !== undefined && topQuota !== rowQuota) return false

  if (effectiveCurrency === 'USD') return true
  if (effectiveCurrency === undefined || effectiveCurrency === null) {
    return confirmedUsd || topQuota === 500000 || rowQuota === 500000
  }
  return false
}
export function applyListing(models: Model[], payload: unknown): Model[] {
  const ids = rows(payload).map((r) => {
    requireData(record(r) && typeof r.id === 'string' && r.id)
    return r.id
  })
  requireData(models.some((m) => ids.includes(m.id)))
  return models.map((m) =>
    m.availability === 'live_verified'
      ? m
      : { ...m, availability: ids.includes(m.id) ? 'listed' : 'pending_gateway_verification' },
  )
}
export function applyPricing(
  models: Model[],
  payload: unknown,
  now: string,
  options: boolean | PricingSyncOptions = {},
): Model[] {
  const opts: PricingSyncOptions =
    typeof options === 'boolean' ? { confirmedUsd: options } : options
  const confirmedUsd = opts.confirmedUsd === true
  const confirmedPublicDefaultGroup = opts.confirmedPublicDefaultGroup === true

  requireData(record(payload) && payload.success === true)
  const entries = new Map<string, Record<string, unknown>>()
  for (const row of rows(payload)) {
    requireData(
      record(row) &&
        typeof row.model_name === 'string' &&
        row.model_name &&
        !entries.has(row.model_name),
    )
    entries.set(row.model_name, row)
  }
  requireData(models.some((m) => entries.has(m.id)))
  const isDefaultUserGroup =
    payload.user_group === undefined || payload.user_group === null || payload.user_group === 'default'

  return models.map((m) => {
    const r = entries.get(m.id)
    if (!r)
      return m.capyPricing.pricingStatus === 'live_synced'
        ? { ...m, capyPricing: { ...m.capyPricing, stale: true } }
        : m
    requireData(Number.isInteger(r.quota_type))
    const mode = resolveBillingMode(r)
    const c: CapyPrice = {
      pricingStatus: 'live_synced',
      source: '/api/pricing',
      verifiedAt: now.slice(0, 10),
      syncedAt: now,
      stale: false,
      currency: 'USD',
      billingMode: mode,
      comparable: false,
      inputPer1MUsd: null,
      outputPer1MUsd: null,
      note:
        mode === 'per_call'
          ? '按次计费，不可按词元比较'
          : mode === 'tiered'
            ? '阶梯或表达式计费，不可按固定词元价比较'
            : '计费方式待确认，不可比较',
    }
    if (mode === 'token' || mode === 'per_call') {
      const groups = payload.group_ratio
      requireData(
        record(groups) &&
          amount(groups.default) &&
          Array.isArray(r.enable_groups) &&
          r.enable_groups.every((g) => typeof g === 'string'),
      )
      const usdConfirmed = resolveUsdQuotaConfirmed(payload, r, confirmedUsd)
      const publicGroupConfirmed = confirmedPublicDefaultGroup && isDefaultUserGroup
      const visible = r.enable_groups.includes('default') && usdConfirmed && publicGroupConfirmed
      if (mode === 'token') {
        requireData(amount(r.model_ratio) && amount(r.completion_ratio))
        if (visible) {
          // New API 标准配额为每美元 500,000 点，仅在币种与公开默认分组均已确认时换算。
          const input = 2 * r.model_ratio * groups.default,
            output = input * r.completion_ratio
          requireData(amount(input) && amount(output))
          Object.assign(c, {
            comparable: true,
            inputPer1MUsd: input,
            outputPer1MUsd: output,
            note: '默认公开分组，未缓存',
          })
        } else if (!usdConfirmed) {
          c.note = '币种或美元配额单位未确认或冲突'
        } else if (!r.enable_groups.includes('default')) {
          c.note = '默认公开分组未启用'
        } else {
          c.note = '未确认公开默认分组倍率，暂不发布固定报价'
        }
      } else {
        requireData(amount(r.model_price))
        if (visible) {
          const price = r.model_price * groups.default
          requireData(amount(price))
          c.pricePerCallUsd = price
        } else if (!publicGroupConfirmed) {
          c.note = '按次计费且未确认公开默认分组倍率'
        }
      }
    }
    return { ...m, capyPricing: c }
  })
}
// Scheduled jobs compare the retained fields, ignoring observation times only.
export function semantic(value: unknown) {
  return JSON.stringify(value, (key, v) =>
    ['syncedAt', 'lastAttemptAt', 'measuredAt', 'verifiedAt'].includes(key) ? undefined : v,
  )
}
