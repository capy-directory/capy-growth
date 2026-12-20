import type { getCompatibleSetupPairs } from './data'
import { calculate, comparableFixed } from './cost-calculator'
import type { CatalogEntry, Model } from './types'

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

function discountDetails(input: number, output: number, officialInput: number, officialOutput: number) {
  if (officialInput <= 0 || officialOutput <= 0) return { split: false, discount: null }
  const a = input / officialInput,
    b = output / officialOutput
  const label = (ratio: number) => {
    if (ratio === 0) return '免费'
    if (ratio === 1) return '与官方同价'
    if (ratio > 1) return '高于官方价'
    const rounded = Number((ratio * 10).toFixed(2))
    return rounded === 0 ? '低于 0.01 折' : rounded === 10 ? '低于官方价' : `约 ${rounded} 折`
  }
  const split = Math.abs(a - b) > Number.EPSILON
  if (split) return { split, discount: `输入${label(a)} · 输出${label(b)}` }
  return { split, discount: a < 1 ? label(a) : null }
}

// Keep the displayed units, price filters and sort keys on the calculator's price basis.
// Cache prices have no equivalent in the sync payload and stay separate.
export function displayPricing(item: CatalogEntry, models: readonly Model[]) {
  const model = models.find((m) => m.id === item.id)
  if (
    model &&
    comparableFixed(item, model) &&
    Number.isFinite(model.officialPricing?.inputPer1MUsd) &&
    Number.isFinite(model.officialPricing?.outputPer1MUsd)
  ) {
    const input = calculate(model, 1, 0)
    const output = calculate(model, 0, 1)
    if (input.estimate !== null && output.estimate !== null) {
      const { discount, split } = discountDetails(
        input.estimate,
        output.estimate,
        input.official,
        output.official,
      )
      const label = discount && !split ? '固定' + discount : (discount ?? billingLabels.fixed)
      return {
        ...item,
        billing: 'fixed' as const,
        inputMin: input.estimate,
        inputMax: input.estimate,
        outputMin: output.estimate,
        outputMax: output.estimate,
        discountLabel: discount,
        label,
        offer: split ? '按固定价计费，' + discount : discount ? '固定价' + discount : '采用固定价',
        comparison: {
          source: input.mode === 'synced' ? '同步价' : '参考价',
          officialInput: input.official,
          officialOutput: output.official,
          discounted:
            discount !== null && (input.estimate < input.official || output.estimate < output.official),
        },
      }
    }
  }
  return {
    ...item,
    discountLabel: null,
    label: billingLabels[item.billing],
    offer: '采用' + billingLabels[item.billing],
    comparison: null,
  }
}
