export interface ProviderSource {
  id: 'openai' | 'anthropic' | 'deepseek'
  name: string
  statusApiUrl: string
  fixSlug: string
  recommendedSetupPath: string
}

export const PROVIDER_SOURCES: ProviderSource[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    statusApiUrl: 'https://status.openai.com/api/v2/summary.json',
    fixSlug: 'openai-429-insufficient-quota',
    recommendedSetupPath: '/setup/codex-cli/gpt-6-2-sol/',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    statusApiUrl: 'https://status.claude.com/api/v2/summary.json',
    fixSlug: 'claude-code-529-overloaded-timeout',
    recommendedSetupPath: '/setup/claude-code/claude-sonnet-5-5/',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    statusApiUrl: 'https://status.deepseek.com/api/v2/summary.json',
    fixSlug: 'deepseek-api-server-busy-timeout',
    recommendedSetupPath: '/setup/cline/deepseek-v4-pro/',
  },
]

export interface HotEventItem {
  providerId: ProviderSource['id']
  providerName: string
  indicator: string
  description: string
  activeIncidentCount: number
  topIncidentTitle: string | null
  alertRecommended: boolean
  fixSlug: string
  recommendedSetupPath: string
  reachable: boolean
}

export interface HotEventSnapshot {
  schemaVersion: '1.0'
  checkedAt: string | null
  consecutiveNoChangeRuns: number
  consecutiveFailureRuns: number
  pausedByCircuitBreaker: boolean
  activeAlerts: number
  events: HotEventItem[]
}

export function parseStatuspageSummary(source: ProviderSource, payload: unknown): HotEventItem {
  const obj = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null
  const status = obj?.status && typeof obj.status === 'object' ? (obj.status as Record<string, unknown>) : null
  const indicator = typeof status?.indicator === 'string' ? status.indicator : 'unknown'
  const description = typeof status?.description === 'string' ? status.description : '状态未知'
  const incidents = Array.isArray(obj?.incidents) ? obj.incidents : []
  const top =
    incidents.length > 0 && incidents[0] && typeof incidents[0] === 'object'
      ? String((incidents[0] as Record<string, unknown>).name ?? '').slice(0, 160) || null
      : null
  const alertRecommended =
    (indicator !== 'none' && indicator !== 'unknown') || incidents.length > 0
  return {
    providerId: source.id,
    providerName: source.name,
    indicator,
    description: description.slice(0, 160),
    activeIncidentCount: incidents.length,
    topIncidentTitle: top,
    alertRecommended,
    fixSlug: source.fixSlug,
    recommendedSetupPath: source.recommendedSetupPath,
    reachable: true,
  }
}

export function computeNextHotSnapshot(
  events: HotEventItem[],
  previous: HotEventSnapshot,
  now: string,
): HotEventSnapshot {
  const reachableCount = events.filter((e) => e.reachable).length
  const totalFailed = reachableCount === 0
  const fingerprint = (list: HotEventItem[]) =>
    JSON.stringify(
      list.map((e) => [e.providerId, e.indicator, e.activeIncidentCount, e.topIncidentTitle]),
    )
  const changed = fingerprint(events) !== fingerprint(previous.events)
  const consecutiveFailureRuns = totalFailed ? previous.consecutiveFailureRuns + 1 : 0
  const consecutiveNoChangeRuns =
    !totalFailed && !changed ? previous.consecutiveNoChangeRuns + 1 : 0
  const pausedByCircuitBreaker = consecutiveFailureRuns >= 3 || consecutiveNoChangeRuns >= 12
  return {
    schemaVersion: '1.0',
    checkedAt: now,
    consecutiveNoChangeRuns,
    consecutiveFailureRuns,
    pausedByCircuitBreaker,
    activeAlerts: events.filter((e) => e.alertRecommended).length,
    events,
  }
}
