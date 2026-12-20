export const protocols = ['openai-chat', 'openai-responses', 'anthropic-messages'] as const
export type ApiProtocol = (typeof protocols)[number]
export type Auth = 'x-api-key' | 'bearer'
export type BillingMode = 'token' | 'per_call' | 'tiered' | 'unknown'
export type CapyPrice = {
  inputPer1MUsd: number | null
  outputPer1MUsd: number | null
  currency: 'USD'
  billingMode: BillingMode
  comparable: boolean
  pricingStatus: 'pending_sync' | 'reference' | 'live_synced'
  source: string | null
  verifiedAt: string | null
  syncedAt: string | null
  stale: boolean
  note: string
  pricePerCallUsd?: number | null
}
export interface Model {
  id: string
  slug: string
  displayName: string
  vendor: string
  lifecycle: 'active'
  verifiedAt: string
  requestedModel: string
  resolvedModel: string | null
  availability: 'pending_gateway_verification' | 'listed' | 'live_verified'
  protocols: ApiProtocol[]
  contextWindow: number
  maxOutput: number
  capabilities: string[]
  requestParamProfile: Partial<
    Record<ApiProtocol, 'max_tokens' | 'max_output_tokens' | 'max_completion_tokens'>
  >
  officialPricing: {
    inputPer1MUsd: number
    outputPer1MUsd: number
    currency: 'USD'
    billingMode: 'token'
    sourceUrl: string
    verifiedAt: string
    tierNote: string
  }
  capyPricing: CapyPrice
  benchmarkEnabled: boolean
  troubleshooting: string
}
export interface Client {
  slug: 'cursor' | 'codex-cli' | 'claude-code' | 'cherry-studio' | 'open-webui' | 'cline'
  name: string
  primaryProtocol: ApiProtocol
  excludedVendors?: string[]
  location: string
  sourceUrl: string
  steps: string[]
  scope: string
  troubleshooting: string
  fix: string
  verificationStatus: 'docs_verified' | 'live_verified'
  verifiedAt: string
}
export const errorCodes = [
  'AUTH_FAILED',
  'RATE_LIMITED',
  'TIMEOUT',
  'UPSTREAM_HTTP_ERROR',
  'STREAM_ERROR',
  'TRUNCATED_STREAM',
  'NETWORK_ERROR',
  'INVALID_RESPONSE',
  'UNSUPPORTED_PROTOCOL',
] as const
export type ErrorCode = (typeof errorCodes)[number]
export interface Metrics {
  ttftMs: number
  totalMs: number
  outputTokens: number | null
  e2eTps: number | null
  genTps: number | null
  estimatedCharsPerSec: number | null
}
export interface Result {
  model: string
  protocol: ApiProtocol
  attempted: number
  succeeded: number
  failed: number
  errorCode: ErrorCode | null
  metrics: Metrics | null
}
export interface CatalogEntry {
  id: string
  vendor: string
  category: 'chat' | 'image'
  group: string
  billing: 'fixed' | 'tiered' | 'offpeak' | 'per_call'
  inputMin?: number
  inputMax?: number
  outputMin?: number
  outputMax?: number
  callMin?: number
  callMax?: number
  cachePrice: number | null
  discountLabel: string | null
  throughputTps: number | null
  score: number | null
  setupSlug: string | null
  featured: boolean
}

export interface Snapshot {
  status: 'unmeasured' | 'measured' | 'partial'
  measuredAt: string | null
  lastAttemptAt: string | null
  stale: boolean
  results: Result[]
}
