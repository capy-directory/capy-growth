import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculate, comparableFixed, estimateCatalogRange, maxVolume } from '../src/lib/cost-calculator'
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
  assert(!comparableFixed(sonnet, { ...synced, capyPricing: { ...synced.capyPricing, comparable: false } }))
  const sEst = estimateCatalogRange(sonnet, 10, 2)!
  assert.equal(sEst.isRange, false)
  assert.equal(Number(sEst.min.toFixed(2)), 16.8)
  const aEst = estimateCatalogRange(astra, 10, 2)!
  assert.equal(aEst.isRange, true)
  assert.equal(aEst.min, 24)
  assert.equal(aEst.max, 42)
  assert.equal(estimateCatalogRange(img, 10, 2), null)
})
