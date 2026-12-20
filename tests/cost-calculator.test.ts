import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculate, comparableFixed, estimateCatalogRange, maxVolume } from '../src/lib/cost-calculator'
import { displayPricing, tier } from '../src/lib/catalog-display'
import { catalog, models } from '../src/lib/data'
const model = structuredClone(models[0])
const c = model.capyPricing
Object.assign(c, { pricingStatus: 'pending_sync', comparable: false, stale: false })
test('zero, fractional and higher than reference estimates are honest', () => {
  assert.equal(calculate(model, 0, 0).estimate, 0)
  assert.equal(calculate(model, 1, 0.5, 0.5).estimate, 3.5)
  assert.equal(calculate(model, 1, 1, 2).difference, -12)
  assert.equal(calculate(model, 3, 3, 0).estimate, 0)
})
test('invalid volumes and multipliers rejected', () => {
  for (const n of [NaN, Infinity, -1, maxVolume + 1, Number.MAX_VALUE]) {
    assert.throws(() => calculate(model, n, 1))
    assert.throws(() => calculate(model, 1, n))
    assert.throws(() => calculate(model, 1, 1, n))
  }
})
test('synced, reference, stale and incomparable modes', () => {
  Object.assign(c, {
    pricingStatus: 'reference',
    billingMode: 'token',
    comparable: true,
    inputPer1MUsd: 0.84,
    outputPer1MUsd: 4.2,
    stale: false,
  })
  const ref = calculate(model, 10, 2, 2)
  assert.equal(ref.mode, 'reference')
  assert.equal(Number(ref.estimate?.toFixed(2)), 16.8)
  c.billingMode = 'tiered'
  c.comparable = false
  assert.equal(calculate(model, 10, 2).mode, 'incomparable')

  Object.assign(c, {
    pricingStatus: 'live_synced',
    billingMode: 'token',
    comparable: true,
    inputPer1MUsd: 1,
    outputPer1MUsd: 3,
  })
  assert.equal(calculate(model, 1, 1, 2).estimate, 4)
  for (const mode of ['tiered', 'per_call', 'unknown'] as const) {
    c.billingMode = mode
    assert.equal(calculate(model, 2, 1).estimate, null)
  }
  c.stale = true
  assert.equal(calculate(model, 2, 1).mode, 'simulation')
})
test('catalog range estimator computes exact and tiered monthly totals', () => {
  const sonnet = catalog.find((x) => x.id === 'claude-sonnet-5-5')!
  const astra = catalog.find((x) => x.id === 'gpt-6.3-astra')!
  const img = catalog.find((x) => x.category === 'image')!
  const ref = structuredClone(models.find((m) => m.id === sonnet.id)!)
  Object.assign(ref.capyPricing, {
    comparable: true,
    billingMode: 'token',
    inputPer1MUsd: sonnet.inputMin,
    outputPer1MUsd: sonnet.outputMin,
    stale: false,
    pricingStatus: 'reference',
  })
  assert(comparableFixed(sonnet, ref))
  assert(!comparableFixed({ ...sonnet, billing: 'tiered' }, ref))
  assert(!comparableFixed({ ...sonnet, billing: 'offpeak' }, ref))
  assert(!comparableFixed(sonnet, { ...ref, capyPricing: { ...ref.capyPricing, comparable: false } }))
  assert(!comparableFixed(sonnet, { ...ref, capyPricing: { ...ref.capyPricing, stale: true } }))
  const synced = structuredClone(ref)
  Object.assign(synced.capyPricing, {
    pricingStatus: 'live_synced',
    billingMode: 'token',
    comparable: true,
    inputPer1MUsd: 2,
    outputPer1MUsd: 10,
    stale: false,
  })
  assert(comparableFixed(sonnet, synced))
  assert.equal(calculate(synced, 5, 0).estimate, 10)
  assert.equal(calculate(synced, 5, 0).difference, 0)
  assert(
    !comparableFixed(sonnet, { ...synced, capyPricing: { ...synced.capyPricing, comparable: false } }),
  )
  const sEst = estimateCatalogRange(sonnet, 10, 2)!
  assert.equal(sEst.isRange, false)
  assert.equal(Number(sEst.min.toFixed(2)), 16.8)
  const aEst = estimateCatalogRange(astra, 10, 2)!
  assert.equal(aEst.isRange, true)
  assert.equal(aEst.min, 24)
  assert.equal(aEst.max, 42)
  assert.equal(estimateCatalogRange(img, 10, 2), null)
})

function displayFixture() {
  const item = catalog.find((m) => m.id === 'claude-sonnet-5-5')!
  const model = structuredClone(models.find((m) => m.id === item.id)!)
  Object.assign(model.officialPricing, { inputPer1MUsd: 2, outputPer1MUsd: 10 })
  Object.assign(model.capyPricing, {
    pricingStatus: 'reference',
    stale: false,
    billingMode: 'token',
    comparable: true,
    inputPer1MUsd: 0.84,
    outputPer1MUsd: 4.2,
  })
  return { item: { ...item, discountLabel: '旧标签' }, model }
}

test('display joins by ID and synced prices replace catalog rates, discounts and tiers', () => {
  const { item, model } = displayFixture()
  Object.assign(model.capyPricing, {
    pricingStatus: 'live_synced',
    inputPer1MUsd: 1.2,
    outputPer1MUsd: 6,
  })
  const row = displayPricing({ ...item, billing: 'tiered' }, [{ ...model, id: 'other' }, model])
  assert.deepEqual([row.inputMin, row.inputMax, row.outputMin, row.outputMax], [1.2, 1.2, 6, 6])
  assert.equal(row.billing, 'fixed')
  assert.equal(row.cachePrice, item.cachePrice)
  assert.equal(tier(row), 'standard')
  assert.equal(row.comparison?.source, '同步价')
  assert.equal(row.label, '固定约 6 折')
  assert.equal(row.offer, '固定价约 6 折')
})

test('reference units compare against the official tier without a live claim', () => {
  const { item, model } = displayFixture()
  const row = displayPricing(item, [model])
  assert.deepEqual(row.comparison, {
    source: '参考价',
    officialInput: 2,
    officialOutput: 10,
    discounted: true,
  })
  assert.equal(row.label, '固定约 4.2 折')
})

test('stale or missing models fall back to the catalog without a saving claim', () => {
  const { item, model } = displayFixture()
  Object.assign(model.capyPricing, { pricingStatus: 'live_synced', stale: true, inputPer1MUsd: 7 })
  for (const list of [[model], [], [{ ...model, id: 'unrelated' }]]) {
    const row = displayPricing(item, list)
    assert.equal(row.inputMin, item.inputMin)
    assert.equal(row.label, '固定价')
    assert.equal(row.offer, '采用固定价')
    assert.equal(row.comparison, null)
    assert.equal(row.discountLabel, null)
  }
})

test('incomparable models keep real ranges and billing, without official comparisons', () => {
  const { item, model } = displayFixture()
  model.capyPricing.comparable = false
  const row = displayPricing({ ...item, billing: 'offpeak', inputMax: 3 }, [model])
  assert.equal(row.inputMax, 3)
  assert.equal(row.label, '分时价')
  assert.equal(row.comparison, null)
  assert.equal(row.discountLabel, null)
})

test('different input and output ratios never share a discount', () => {
  const { item, model } = displayFixture()
  model.capyPricing.outputPer1MUsd = 6
  assert.equal(displayPricing(item, [model]).label, '输入约 4.2 折 · 输出约 6 折')
  assert.equal(displayPricing(item, [model]).offer, '按固定价计费，输入约 4.2 折 · 输出约 6 折')
  model.capyPricing.outputPer1MUsd = 12
  assert.equal(displayPricing(item, [model]).label, '输入约 4.2 折 · 输出高于官方价')
  model.capyPricing.inputPer1MUsd = 2
  assert.equal(displayPricing(item, [model]).comparison?.discounted, false)
})
