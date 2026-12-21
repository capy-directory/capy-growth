import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import router from '../src/worker/token-router'

const htmlPolicy = 'public, max-age=60, s-maxage=300'
const fallbackPolicy = 'public, max-age=60, s-maxage=3600'
const legacyPolicy = 'public, max-age=60, s-maxage=86400, stale-while-revalidate=600'
const staticPolicy = 'public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400'
const clientPolicy = 'public, max-age=60'
const site = 'https://capy.top/token'
const fallbackSite = 'https://capy.top/__stale_fallback/token'

function fixture(t: TestContext) {
  const env = {
    now: 1_800_000_000_000,
    price: '0.84',
    status: 200,
    fail: false,
    failFallbackLookup: false,
    varyStar: false,
    delay: 0,
    calls: [] as string[],
    lookups: [] as string[],
    matches: [] as Response[],
    puts: [] as Response[],
    entries: new Map<string, { headers: Headers; text: string; storedAt: number }>(),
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
    if (env.varyStar) response.headers.set('vary', '*')
    env.upstream.push(response)
    return response
  })
  const cache = {
    async match(key: Request) {
      env.lookups.push(key.url)
      if (env.failFallbackLookup && key.url.startsWith(fallbackSite))
        throw new Error('cache unavailable')
      const entry = env.entries.get(key.url)
      if (!entry) return undefined
      // The edge expires entries independently of the worker's x-capy-cached-at guard.
      const policy = entry.headers.get('cache-control') ?? ''
      const ttl = /\bs-maxage=(\d+)/i.exec(policy) ?? /\bmax-age=(\d+)/i.exec(policy)
      if (!ttl || env.now - entry.storedAt >= Number(ttl[1]) * 1000) {
        env.entries.delete(key.url)
        return undefined
      }
      const cached = new Response(entry.text, { headers: entry.headers })
      env.matches.push(cached)
      return cached
    },
    async put(key: Request, response: Response) {
      env.puts.push(response)
      if (response.headers.get('vary') === '*') throw new TypeError('Vary: *')
      env.entries.set(key.url, {
        headers: new Headers(response.headers),
        text: await response.text(),
        storedAt: env.now,
      })
    },
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'caches')
  Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: cache } })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'caches', original)
    else Reflect.deleteProperty(globalThis, 'caches')
    for (const source of ['upstream', 'matches', 'puts'] as const) {
      env[source].forEach((response, index) => {
        assert.ok(response.bodyUsed, `unread ${source} body #${index}`)
      })
    }
  })

  async function get(path = '/', method = 'GET') {
    return router.fetch(new Request(site + path, { method }), undefined, {
      waitUntil: () => assert.fail('cache writes must complete before returning'),
    })
  }
  return { env, get }
}

test('HTML stores independent 300s and 3600s copies and hits at 299s during an outage', async (t) => {
  const { env, get } = fixture(t)
  const first = await get()
  assert.equal(first.headers.get('x-token-cache'), 'MISS')
  assert.equal(first.headers.get('cache-control'), clientPolicy)
  assert.equal(await first.text(), '<p>0.84</p>')
  assert.equal(env.entries.get(site + '/')!.headers.get('cache-control'), htmlPolicy)
  const fallback = env.entries.get(fallbackSite + '/')!
  assert.equal(fallback.headers.get('cache-control'), fallbackPolicy)
  assert.equal(fallback.headers.get('x-capy-cached-at'), String(env.now))
  assert.equal(fallback.text, '<p>0.84</p>')
  env.now += 299_000
  env.status = 503
  const hit = await get('/?card=1')
  assert.equal(hit.headers.get('x-token-cache'), 'HIT')
  assert.equal(hit.headers.get('cache-control'), clientPolicy)
  assert.equal(await hit.text(), '<p>0.84</p>')
  assert.deepEqual(env.calls, ['/'])
  assert.deepEqual(env.lookups, [site + '/', site + '/'])
})

for (const age of [300_000, 301_000, 23 * 3600_000]) {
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
      assert.equal(env.entries.get(fallbackSite + path)!.text, '<p>0.86</p>')
      const hit = await get(path)
      assert.equal(hit.headers.get('x-token-cache'), 'HIT')
      assert.equal(await hit.text(), '<p>0.86</p>')
    }
    assert.ok(env.lookups.every((url) => !url.startsWith(fallbackSite)))
  })
}

test('legacy 24h entries and missing timestamps cannot supply hits or error fallbacks', async (t) => {
  const { env, get } = fixture(t)
  await (await get()).text()
  const old = env.entries.get(site + '/')!
  old.headers.set('cache-control', legacyPolicy)
  env.entries.delete(fallbackSite + '/')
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
  env.entries.get(fallbackSite + '/')!.headers.delete('x-capy-cached-at')
  env.fail = true
  await assert.rejects(get(), /offline/)
  assert.deepEqual(
    env.matches.map((r) => r.headers.get('cache-control')),
    [legacyPolicy, legacyPolicy, htmlPolicy, fallbackPolicy],
  )
})

for (const age of [301, 3599, 3601]) {
  for (const failure of ['503', 'offline']) {
    test(`HTML at ${age}s with upstream ${failure} observes the independent fallback TTL`, async (t) => {
      const { env, get } = fixture(t)
      const path = '/pricing/?plan=pro'
      await (await get(path)).text()
      env.now += age * 1000
      env.price = '0.86'
      env.status = 503
      env.fail = failure === 'offline'
      if (age < 3600) {
        const stale = await get(path)
        assert.equal(stale.status, 200)
        assert.equal(stale.headers.get('x-token-cache'), 'STALE')
        assert.equal(stale.headers.get('cache-control'), clientPolicy)
        assert.equal(await stale.text(), '<p>0.84</p>')
        assert.equal(env.matches.length, 1)
      } else if (env.fail) {
        await assert.rejects(get(path), /offline/)
      } else {
        const failed = await get(path)
        assert.equal(failed.status, 503)
        assert.equal(failed.headers.get('x-token-cache'), 'BYPASS')
        assert.equal(await failed.text(), '<p>0.86</p>')
      }
      assert.deepEqual(env.calls, ['/pricing/', '/pricing/'])
      assert.deepEqual(env.lookups, [site + path, site + path, fallbackSite + path])
      assert.equal(env.entries.has(site + path), false)
      assert.equal(env.entries.has(fallbackSite + path), age < 3600)
      assert.equal(env.puts.length, 2)
    })
  }
}

test('404 skips fallback and a slow failure cannot extend the one-hour window', async (t) => {
  const { env, get } = fixture(t)
  await (await get()).text()
  env.now += 301_000
  env.status = 404
  const missing = await get()
  assert.equal(missing.status, 404)
  await missing.text()
  assert.deepEqual(env.lookups, [site + '/', site + '/'])
  env.fail = true
  env.delay = 3300_000
  await assert.rejects(get(), /offline/)
  assert.equal(env.matches.length, 0)
})

test('fallback lookup failure preserves the original 503 body or fetch exception', async (t) => {
  const { env, get } = fixture(t)
  env.failFallbackLookup = true
  env.status = 503
  const failed = await get()
  assert.equal(failed.status, 503)
  assert.equal(await failed.text(), '<p>0.84</p>')
  const head = await get('/', 'HEAD')
  assert.equal(head.status, 503)
  assert.equal(head.body, null)
  env.fail = true
  await assert.rejects(get(), /offline/)
  assert.equal(env.lookups.filter((url) => url === fallbackSite + '/').length, 3)
})

test('a returned copy with an expired timestamp is discarded even before edge eviction', async (t) => {
  const { env, get } = fixture(t)
  await (await get()).text()
  for (const entry of env.entries.values()) {
    entry.headers.set('x-capy-cached-at', String(env.now - 3601_000))
  }
  env.status = 503
  const failed = await get()
  assert.equal(failed.status, 503)
  await failed.text()
  assert.equal(env.matches.length, 2)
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
  env.now += 3300_000
  const expired = await get('/', 'HEAD')
  assert.equal(expired.status, 502)
  assert.equal(expired.body, null)
})

for (const method of ['GET', 'HEAD']) {
  test(`${method} releases every rejected Vary: * write and preserves the client response`, async (t) => {
    const { env, get } = fixture(t)
    env.varyStar = true
    for (const path of ['/', '/pricing.json']) {
      const client = await get(path, method)
      assert.equal(client.headers.get('x-token-cache'), 'MISS')
      assert.ok(env.puts.every((response) => response.bodyUsed))
      if (method === 'HEAD') assert.equal(client.body, null)
      else if (path === '/') assert.equal(await client.text(), '<p>0.84</p>')
      else assert.deepEqual(await client.json(), { price: '0.84' })
    }
    assert.equal(env.puts.length, 3)
    assert.equal(env.entries.size, 0)
  })
}

test('static, discovery, API and non-read requests never consult HTML fallback on errors', async (t) => {
  const { env, get } = fixture(t)
  env.status = 503
  for (const path of ['/brand/logo.svg', '/pricing.json', '/_astro/main.js', '/api/status/']) {
    const failed = await get(path)
    assert.equal(failed.status, 503)
    await failed.text()
  }
  env.fail = true
  await assert.rejects(get('/api/status/'), /offline/)
  await assert.rejects(get('/', 'POST'), /offline/)
  assert.deepEqual(env.lookups, [
    site + '/brand/logo.svg',
    site + '/pricing.json',
    site + '/_astro/main.js',
  ])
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
  assert.equal(env.entries.size, policies.size)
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
