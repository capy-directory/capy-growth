import { test } from 'node:test'
import assert from 'node:assert/strict'
import { models, clients } from '../src/lib/data'
import { applyPricing, applyListing, semantic } from '../src/lib/pricing-sync-core'
import { calculate } from '../src/lib/cost-calculator'
import { renderAgents } from '../src/lib/agent-render'
import { siteOrigin } from '../src/lib/url-safety'
import { sync } from '../scripts/sync-pricing'

const model = models[0]
const row = {
  model_name: model.id,
  quota_type: 0,
  model_ratio: 2,
  completion_ratio: 4,
  enable_groups: ['default'],
}
const payload = { success: true, data: [row], currency: 'USD', group_ratio: { default: 0.5 } }
const now = '2026-12-20T01:00:00Z'
const mapPublic = (value: unknown) =>
  applyPricing([model], value, now, { confirmedPublicDefaultGroup: true })[0].capyPricing

test('USD token ratio, public group, per-call, tiered, currency conflict and unknown pricing', () => {
  const price = mapPublic(payload)
  assert.equal(price.inputPer1MUsd, 2)
  assert.equal(price.outputPer1MUsd, 8)
  assert(price.comparable && price.pricingStatus === 'live_synced')

  // Unconfirmed public default group or account-specific user_group must not publish fixed comparable price
  const unconfirmed = applyPricing([model], payload, now)[0].capyPricing
  assert(!unconfirmed.comparable && unconfirmed.inputPer1MUsd === null && unconfirmed.outputPer1MUsd === null)
  const vipUser = mapPublic({ ...payload, user_group: 'vip' })
  assert(!vipUser.comparable && vipUser.inputPer1MUsd === null && vipUser.outputPer1MUsd === null)

  // Tiered expression, unknown billing_mode, top/row currency conflict, quota conflict
  const tieredModel = applyPricing(
    [model],
    {
      ...payload,
      data: [{ ...row, billing_mode: 'tiered_expr', billing_expr: 'tokens > 100000 ? 2 : 1' }],
    },
    now,
    { confirmedPublicDefaultGroup: true },
  )[0]
  assert.equal(tieredModel.capyPricing.billingMode, 'tiered')
  assert.equal(tieredModel.capyPricing.comparable, false)
  assert.equal(tieredModel.capyPricing.inputPer1MUsd, null)
  assert.equal(calculate(tieredModel, 10, 2).mode, 'incomparable')
  const agentPricing = JSON.parse(renderAgents(siteOrigin(), [tieredModel], clients)['pricing.json'])
  assert.equal(agentPricing.models[0].capyPricing.comparable, false)
  assert.equal(agentPricing.models[0].capyPricing.inputPer1MUsd, null)

  const pluginVariantModel = applyPricing(
    [model],
    {
      ...payload,
      data: [
        {
          ...row,
          billing_mode: 'tiered_expr',
          billing_expr: 'tokens > 100000 ? 2 : 1',
          billing_plugin_variants: [
            { plugin: 'web_search', billing_mode: 'tiered_expr', billing_expr: 'tokens > 100000 ? 2 : 1' },
          ],
        },
      ],
    },
    now,
    { confirmedPublicDefaultGroup: true },
  )[0]
  assert.equal(pluginVariantModel.capyPricing.billingMode, 'unknown')
  assert.equal(pluginVariantModel.capyPricing.comparable, false)
  assert.equal(pluginVariantModel.capyPricing.inputPer1MUsd, null)
  assert.equal(pluginVariantModel.capyPricing.outputPer1MUsd, null)
  assert.equal(calculate(pluginVariantModel, 10, 2).mode, 'incomparable')
  const pluginAgentPricing = JSON.parse(
    renderAgents(siteOrigin(), [pluginVariantModel], clients)['pricing.json'],
  )
  assert.equal(pluginAgentPricing.models[0].capyPricing.comparable, false)
  assert.equal(pluginAgentPricing.models[0].capyPricing.inputPer1MUsd, null)

  for (const value of [
    { ...payload, currency: 'CNY' },
    { ...payload, currency: 'CNY', data: [{ ...row, currency: 'USD' }] },
    { ...payload, currency: 'USD', data: [{ ...row, currency: 'CNY' }] },
    { ...payload, currency: undefined },
    { ...payload, quota_per_unit: 100 },
    { ...payload, quota_per_unit: 500000, data: [{ ...row, quota_per_unit: 100000 }] },
    { ...payload, data: [{ ...row, enable_groups: ['vip'] }] },
    { ...payload, data: [{ ...row, quota_type: 77 }] },
    { ...payload, data: [{ ...row, billing_mode: 'custom_plugin_v2' }] },
    { ...payload, data: [{ ...row, billing_expr: 'context > 128000 ? 4 : 2' }] },
    { ...payload, data: [{ ...row, plugin_pricing: { web_search: 0.01 } }] },
  ]) {
    const c = mapPublic(value)
    assert(!c.comparable && c.inputPer1MUsd === null && c.outputPer1MUsd === null)
  }

  const call = mapPublic({ ...payload, data: [{ ...row, quota_type: 1, model_price: 2 }] })
  assert.equal(call.billingMode, 'per_call')
  assert.equal(call.pricePerCallUsd, 1)
  assert(!call.comparable)

  const unconfirmedCall = applyPricing(
    [model],
    { ...payload, data: [{ ...row, quota_type: 1, model_price: 2 }] },
    now,
  )[0].capyPricing
  assert.equal(unconfirmedCall.billingMode, 'per_call')
  assert.equal(unconfirmedCall.pricePerCallUsd, undefined)
})

test('listing cannot confer live status, semantic detection ignores only observation time', () => {
  const base = { ...model, availability: 'pending_gateway_verification' as const }
  const [listed] = applyListing([base], { data: [{ id: base.id }] })
  assert.equal(listed.availability, 'listed')
  assert.equal(listed.capyPricing, base.capyPricing)
  assert.equal(semantic({ ...listed, syncedAt: 0 }), semantic({ ...listed, syncedAt: 1 }))
  assert.notEqual(semantic({ ...listed, stale: true }), semantic({ ...listed, stale: false }))
  assert.notEqual(semantic(base), semantic(listed))
})

test('credential scoping and redirection policy', async () => {
  const calls: string[] = []
  const res = await sync(
    {
      CAPY_ACCESS_TOKEN: 'account',
      CAPY_USER_ID: '42',
      CAPY_API_KEY: 'model',
      CAPY_CONFIRMED_PUBLIC_GROUP: 'true',
    },
    async (url, init) => {
      const u = new URL(String(url)),
        h = new Headers(init?.headers)
      assert.equal(u.origin, 'https://api.capy.top')
      assert.equal(init?.redirect, 'error')
      calls.push(u.pathname)
      const pricing = u.pathname === '/api/pricing'
      assert.equal(h.get('New-Api-User'), pricing ? '42' : null)
      assert.equal(h.get('Authorization'), 'Bearer ' + (pricing ? 'account' : 'model'))
      return Response.json(pricing ? payload : { data: [{ id: model.id }] })
    },
    async () => {},
  )
  assert.equal(res.skipped, false)
  assert.deepEqual(calls, ['/api/pricing', '/v1/models'])
})

test('preserve prior snapshot on auth, rate, upstream, HTML, empty, malformed, drift and partial failures', async () => {
  let writes = 0
  const save = async () => {
    writes++
  }
  for (const response of [
    ...[401, 403, 429, 500, 503].map((status) => new Response(null, { status })),
    new Response('<html>sign in</html>'),
    new Response('{', { headers: { 'content-type': 'application/json' } }),
    ...[
      { ...payload, success: false },
      { ...payload, data: [] },
      { ...payload, data: [{}] },
      { ...payload, group_ratio: null },
      { ...payload, data: [{ ...row, model_ratio: '2' }] },
      { ...payload, data: [{ ...row, completion_ratio: -1 }] },
      { ...payload, data: [row, row] },
    ].map((x) => Response.json(x)),
  ])
    await assert.rejects(
      sync({ CAPY_ACCESS_TOKEN: 'account', CAPY_USER_ID: '42' }, async () => response, save),
    )
  await assert.rejects(
    sync(
      { CAPY_ACCESS_TOKEN: 'account', CAPY_USER_ID: '42', CAPY_API_KEY: 'model' },
      async (url) =>
        String(url).endsWith('pricing') ? Response.json(payload) : Response.json({ data: [] }),
      save,
    ),
  )
  const skipped = await sync(
    {},
    async () => {
      throw new Error('Unexpected call')
    },
    save,
  )
  assert.equal(skipped.skipped, true)
  assert.equal(writes, 0)
})
