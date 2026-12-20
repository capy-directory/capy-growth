import type { CatalogEntry, Model } from './types'
export const maxVolume = 1_000_000

export function calculate(model: Model, input: number, output: number, factor = 1) {
  if (
    ![input, output].every((n) => Number.isFinite(n) && n >= 0 && n <= maxVolume) ||
    !Number.isFinite(factor) ||
    factor < 0 ||
    factor > 3
  )
    throw new RangeError('Invalid simulation')
  const o = model.officialPricing,
    c = model.capyPricing
  const total = (i: number, out: number) => {
    const sum = i * input + out * output
    if (i < 0 || out < 0 || !Number.isFinite(sum) || sum > Number.MAX_SAFE_INTEGER / 100)
      throw new RangeError('Invalid price')
    return sum
  }
  const official = total(o.inputPer1MUsd, o.outputPer1MUsd)
  const verified = (c.pricingStatus === 'live_synced' || c.pricingStatus === 'reference') && !c.stale
  if (
    verified &&
    (!c.comparable || c.billingMode !== 'token' || c.inputPer1MUsd === null || c.outputPer1MUsd === null)
  )
    return { mode: 'incomparable', official, estimate: null, difference: null } as const
  const estimate = verified ? total(c.inputPer1MUsd!, c.outputPer1MUsd!) : official * factor
  return {
    mode: !verified ? 'simulation' : c.pricingStatus === 'live_synced' ? 'synced' : 'reference',
    official,
    estimate,
    difference: official - estimate,
  } as const
}

export function estimateCatalogRange(item: CatalogEntry, input: number, output: number) {
  if (![input, output].every((n) => Number.isFinite(n) && n >= 0 && n <= maxVolume))
    throw new RangeError('Invalid volume')
  if (
    item.category !== 'chat' ||
    typeof item.inputMin !== 'number' ||
    typeof item.inputMax !== 'number' ||
    typeof item.outputMin !== 'number' ||
    typeof item.outputMax !== 'number'
  ) {
    return null
  }
  const min = item.inputMin * input + item.outputMin * output
  const max = item.inputMax * input + item.outputMax * output
  if (!Number.isFinite(min) || !Number.isFinite(max)) throw new RangeError('Invalid estimate')
  return {
    min,
    max,
    isRange: min !== max,
  }
}

export function canEstimate(item: CatalogEntry) {
  return estimateCatalogRange(item, 1, 1) !== null
}

export function comparableFixed(item: CatalogEntry, model?: Model): boolean {
  if (
    model?.id !== item.id ||
    model.capyPricing.comparable !== true ||
    model.capyPricing.billingMode !== 'token' ||
    model.capyPricing.stale ||
    model.capyPricing.inputPer1MUsd === null ||
    model.capyPricing.outputPer1MUsd === null
  ) {
    return false
  }
  if (model.capyPricing.pricingStatus === 'live_synced') return true
  return (
    model.capyPricing.pricingStatus === 'reference' &&
    item.billing === 'fixed' &&
    item.inputMin === item.inputMax &&
    item.outputMin === item.outputMax
  )
}
