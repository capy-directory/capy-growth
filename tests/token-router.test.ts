import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import router from '../src/worker/token-router'

const htmlPolicy = 'public, max-age=60, s-maxage=300'
const legacyPolicy = 'public, max-age=60, s-maxage=86400, stale-while-revalidate=600'
const staticPolicy = 'public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400'
const clientPolicy = 'public, max-age=60'
const site = 'https://capy.top/token'

function fixture(t: TestContext) {
  const env = {
    now: 1_800_000_000_000,
    price: '0.84',
    status: 200,
    fail: false,
    delay: 0,
    calls: [] as string[],
    matches: [] as Response[],
    entries: new Map<string, { headers: Headers; text: string }>(),
    upstream: [] as Response[],
  }
  t.mock.method(Date, 'now', () => env.now)
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    const path = new URL(url).pathname
    env.calls.push(path)
    env.now += env.delay
    if (env.fail) throw new Error('offline')
    const html = path.endsWith('/')
    const response = new Response(html ? `<p>${env.price}</p>` : JSON.stringify({ price: env.price }), {
      status: env.status,
      headers: { 'content-type': html ? 'text/html; charset=utf-8' : 'application/json' },
    })
    env.upstream.push(response)
    return response
  })
  const cache = {
    async match(key: Request) {
      const entry = env.entries.get(key.url)
      if (!entry) return undefined
      // Simulate expiry for discovery files, but expose stale HTML to exercise the worker guard.
      const age = env.now - Number(entry.headers.get('x-capy-cached-at'))
      if (entry.headers.get('cache-control') === 'public, max-age=300' && age > 300_000) return undefined
      const cached = new Response(entry.text, { headers: entry.headers })
      env.matches.push(cached)
      return cached
    },
    async put(key: Request, response: Response) {
      env.entries.set(key.url, { headers: response.headers, text: await response.text() })
    },
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'caches')
  Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: cache } })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'caches', original)
    else Reflect.deleteProperty(globalThis, 'caches')
  })

  async function get(path = '/', method = 'GET') {
    const pending: Promise<unknown>[] = []
    const response = await router.fetch(new Request(site + path, { method }), undefined, {
      waitUntil: (promise) => pending.push(promise),
    })
    await Promise.all(pending)
    return response
  }
  return { env, get }
}

test('HTML uses a 300s edge TTL, 60s browser TTL and hits through the exact fresh boundary', async (t) => {
  const { env, get } = fixture(t)
  const first = await get()
  assert.equal(first.headers.get('x-token-cache'), 'MISS')
  assert.equal(first.headers.get('cache-control'), clientPolicy)
  assert.equal(await first.text(), '<p>0.84</p>')
  assert.equal(env.entries.get(site + '/')!.headers.get('cache-control'), htmlPolicy)
  env.now += 300_000
  const hit = await get('/?card=1')
  assert.equal(hit.headers.get('x-token-cache'), 'HIT')
  assert.equal(hit.headers.get('cache-control'), clientPolicy)
  assert.equal(await hit.text(), '<p>0.84</p>')
  assert.deepEqual(env.calls, ['/'])
})

for (const age of [300_001, 23 * 3600_000]) {
  test(`first HTML request at age ${age}ms reflects the new pricing.json version`, async (t) => {
    const { env, get } = fixture(t)
    const pages = ['/pricing/', '/', '/setup/', '/setup/codex-cli/gpt-6-3-astra/']
    for (const path of pages) assert.equal(await (await get(path)).text(), '<p>0.84</p>')
    assert.deepEqual(await (await get('/pricing.json')).json(), { price: '0.84' })
    env.price = '0.86'
    env.now += age
    const pricing = await (await get('/pricing.json')).json()
    assert.equal(pricing.price, '0.86')
    for (const path of pages) {
      const fresh = await get(path)
      assert.equal(fresh.headers.get('x-token-cache'), 'MISS')
      assert.equal(await fresh.text(), `<p>${pricing.price}</p>`)
      const hit = await get(path)
      assert.equal(hit.headers.get('x-token-cache'), 'HIT')
      assert.equal(await hit.text(), '<p>0.86</p>')
    }
    assert.ok(env.matches.every((r) => r.bodyUsed))
  })
}

test('legacy 24h entries and missing timestamps cannot supply hits or error fallbacks', async (t) => {
  const { env, get } = fixture(t)
  await (await get()).text()
  const old = env.entries.get(site + '/')!
  old.headers.set('cache-control', legacyPolicy)
  env.price = '0.86'
  env.status = 502
  const failed = await get()
  assert.equal(failed.status, 502)
  await failed.text()
  env.status = 200
  assert.equal(await (await get()).text(), '<p>0.86</p>')
  const current = env.entries.get(site + '/')!
  assert.equal(current.headers.get('cache-control'), htmlPolicy)
  current.headers.delete('x-capy-cached-at')
  env.fail = true
  await assert.rejects(get(), /offline/)
  assert.ok(env.matches.every((r) => r.bodyUsed))
})

test('only 5xx and fetch failures may use stale HTML up to one hour from cache insertion', async (t) => {
  const { env, get } = fixture(t)
  await (await get()).text()
  env.now += 301_000
  env.status = 404
  const missing = await get()
  assert.equal(missing.status, 404)
  await missing.text()
  env.status = 502
  const stale = await get()
  assert.equal(stale.headers.get('x-token-cache'), 'STALE')
  assert.equal(stale.headers.get('cache-control'), clientPolicy)
  assert.equal(await stale.text(), '<p>0.84</p>')
  assert.ok(env.upstream.at(-1)!.bodyUsed)
  env.now += 3600_000 - 301_000
  env.fail = true
  const fallback = await get()
  assert.equal(fallback.headers.get('x-token-cache'), 'STALE')
  assert.equal(await fallback.text(), '<p>0.84</p>')
  env.delay = 1
  await assert.rejects(get(), /offline/)
  env.fail = false
  const expired = await get()
  assert.equal(expired.status, 502)
  await expired.text()
  assert.ok(env.matches.every((r) => r.bodyUsed))
})

test('HEAD populates GET without returning a body and releases unused cache and error streams', async (t) => {
  const { env, get } = fixture(t)
  assert.equal((await get('/', 'HEAD')).body, null)
  assert.equal(await (await get()).text(), '<p>0.84</p>')
  assert.equal((await get('/', 'HEAD')).body, null)
  assert.deepEqual(env.calls, ['/'])
  env.now += 301_000
  env.status = 502
  const stale = await get('/', 'HEAD')
  assert.equal(stale.headers.get('x-token-cache'), 'STALE')
  assert.equal(stale.body, null)
  assert.ok(env.matches.every((r) => r.bodyUsed))
  assert.ok(env.upstream.every((r) => r.bodyUsed))
})

test('discovery, static and immutable assets retain their TTLs, and API requests bypass cache', async (t) => {
  const { env, get } = fixture(t)
  const discovery = [
    '/pricing.json',
    '/llms.txt',
    '/llms-full.txt',
    '/SKILL.md',
    '/.well-known/agent.json',
  ]
  const policies = new Map(discovery.map((path) => [path, 'public, max-age=300']))
  policies.set('/brand/hardware-node.webp', staticPolicy)
  policies.set('/fonts/inter-400-7.woff2', staticPolicy)
  policies.set('/_astro/app.hash.js', 'public, max-age=31536000, s-maxage=31536000, immutable')
  for (const [path, policy] of policies) {
    const first = await get(path)
    assert.equal(first.headers.get('cache-control'), policy)
    assert.equal(env.entries.get(site + path)!.headers.get('cache-control'), policy)
    const hit = await get(path)
    assert.equal(hit.headers.get('x-token-cache'), 'HIT')
    assert.equal(await hit.text(), await first.text())
  }
  env.entries.get(site + '/pricing.json')!.headers.set('cache-control', staticPolicy)
  env.price = '0.86'
  assert.deepEqual(await (await get('/pricing.json')).json(), { price: '0.86' })
  for (const method of ['GET', 'POST']) {
    const api = await get('/api/status/', method)
    assert.equal(api.headers.get('cache-control'), 'no-store')
    assert.equal(api.headers.get('x-token-cache'), null)
    await api.text()
  }
  assert.equal(env.entries.has(site + '/api/status/'), false)
  assert.deepEqual(env.calls.slice(-2), ['/api/status/', '/api/status/'])
})
