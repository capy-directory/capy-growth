import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculate, maxVolume } from '../src/lib/cost-calculator'
import { models } from '../src/lib/data'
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
