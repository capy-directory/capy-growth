import type { getCompatibleSetupPairs } from './data'
import type { CatalogEntry } from './types'

export const billingLabels = {
  fixed: '固定价',
  tiered: '阶梯价',
  offpeak: '分时价',
  per_call: '按次计费',
}

export function price(min?: number, max?: number) {
  if (min == null) return '—'
  return 'Ⓥ ' + (max == null || max === min ? min : `${min}–${max}`)
}

export function tier(item: CatalogEntry) {
  if (item.billing === 'per_call') return 'per_call'
  if (item.inputMin == null) return 'unknown'
  return item.inputMin <= 1 ? 'economy' : item.inputMin <= 5 ? 'standard' : 'flagship'
}

export function setupPath(item: CatalogEntry, pairs: ReturnType<typeof getCompatibleSetupPairs>) {
  const preferred =
    item.vendor === 'OpenAI' ? 'codex-cli' : item.vendor === 'Anthropic' ? 'claude-code' : 'cline'
  return pairs.find((p) => p.model.slug === item.setupSlug && p.client.slug === preferred)?.path
}
