import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { JSDOM } from 'jsdom'
import { inspectPage, paths, sitemap, verify } from '../scripts/verify-dist'
import { getCompatibleSetupPairs, isCompatible, defaultSetupPair, models, clients } from '../src/lib/data'
import { siteOrigin } from '../src/lib/url-safety'
import { load } from 'cheerio'

const read = (file: string) => readFileSync(resolve('dist', file.replace(/^\//, '')), 'utf8')
test('exact HTML inventory, canonical and sitemap sets, JSON-LD, discovery, 404, robots and local assets', () => {
  verify()
  assert.deepEqual(sitemap(), new Set(paths))
  const index = read('sitemap-index.xml')
  const shard = new URL(load(index, { xml: true })('loc').first().text()).pathname
  for (const mutated of [
    read(shard).replace(siteOrigin(), siteOrigin() + '.invalid'),
    read(shard).replace(/<url>.*?<\/url>/, ''),
    read(shard).replace('</urlset>', `<url><loc>${siteOrigin()}/extra/</loc></url></urlset>`),
    read(shard).replace('<url><loc>', '<url><extra><loc>').replace('</loc></url>', '</loc></extra></url>'),
    read(shard).replace('<loc>', '<loc xmlns="https://evil.example/ns">'),
  ]) {
    assert.throws(() =>
      assert.deepEqual(
        sitemap((f) => (f === 'sitemap-index.xml' ? index : mutated)),
        new Set(paths),
      ),
    )
  }
})
test('fails closed on injected script, external font, foreign canonical, duplicate title, base tag and robots directives', () => {
  const home = read('index.html')
  for (const text of [
    home.replace('</head>', '<title>extra</title></head>'),
    home.replace('</head>', '<style>@import "https://fonts.googleapis.com/";</style></head>'),
    home.replace('</head>', '<meta name="ROBOTS" content="NOINDEX, follow"></head>'),
    home.replace('</head>', '<meta name="robots" content="none"></head>'),
    home.replace('</head>', '<base href="https://evil.example/"></head>'),
    home.replace('</head>', '<script>window.pwn=1</script></head>'),
    home.replace('querySelector("code").textContent', '"tampered-clipboard-payload"'),
    home.replace(
      'for(const e of document.querySelectorAll("[data-snippet]")){const t=e.querySelector("button");t.onclick=async()=>{try{await navigator.clipboard.writeText(e.querySelector("code").textContent),t.textContent="已复制"}catch{t.textContent="请手动复制"}setTimeout(()=>t.textContent="复制",1800)}}',
      'for(const navigator of document.querySelectorAll("[data-snippet]")){const t=navigator.querySelector("button");t.onclick=async()=>{try{await navigator.clipboard.writeText(navigator.querySelector("code").textContent),t.textContent="已复制"}catch{t.textContent="请手动复制"}setTimeout(()=>t.textContent="复制",1800)}}',
    ),
    home.replace(
      'for(const e of document.querySelectorAll("[data-snippet]")){const t=e.querySelector("button");t.onclick=async()=>{try{await navigator.clipboard.writeText(e.querySelector("code").textContent),t.textContent="已复制"}catch{t.textContent="请手动复制"}setTimeout(()=>t.textContent="复制",1800)}}',
      'for(const e of document.querySelectorAll("[data-snippet]")){const e=e.querySelector("button");e.onclick=async()=>{try{await navigator.clipboard.writeText(e.querySelector("code").textContent),e.textContent="已复制"}catch{e.textContent="请手动复制"}setTimeout(()=>e.textContent="复制",1800)}}',
    ),
    home.replace('WebPage', '</script><script>'),
    home.replace('WebPage', '<unsafe>'),
    home.replace(siteOrigin() + '/', siteOrigin() + '.invalid/'),
  ])
    assert.throws(() => inspectPage(text, '/'))
})
test('every setup has matching server-rendered client, model, protocol and independent steps', () => {
  const homeDom = load(read('index.html'))
  const def = defaultSetupPair()
  assert.equal(homeDom('#client').val(), def.client.slug)
  assert.equal(homeDom('#model').val(), def.model.id)
  assert(isCompatible(def.client, def.model))

  for (const { path, client, model } of getCompatibleSetupPairs()) {
    const $ = load(read(path + 'index.html'))
    assert.equal($('#client').val(), client.slug)
    assert.equal($('#model').val(), model.id)
    assert.equal($('#key').attr('type'), 'password')
    assert.equal($('#key').attr('autocomplete'), 'off')
    assert.equal($('form').length, 0)
    assert($('main').text().includes(model.troubleshooting))
    assert($('main').text().includes(client.scope))
    assert.equal($('ol li').length, client.steps.length)
    assert.deepEqual(
      $('#model option')
        .toArray()
        .map((x) => $(x).val()),
      models.filter((m) => isCompatible(client, m)).map((m) => m.id),
    )
  }
})
async function mount(path: string) {
  const dom = new JSDOM(read(path + 'index.html'), { url: siteOrigin() + path })
  const win = dom.window
  Object.assign(globalThis, { document: win.document, addEventListener: win.addEventListener.bind(win) })
  const src = win.document
    .querySelector<HTMLScriptElement>('script[type=module][src]')!
    .getAttribute('src')!
  await import(pathToFileURL(resolve('dist', src.slice(1))).href)
  return win
}
test('built builder keeps input local, clears old key on invalid paste, switches compatible clients and authentication', async (t) => {
  const copied: string[] = []
  const send = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Unexpected network')
  })
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (s: string) => {
        copied.push(s)
      },
    },
  })
  const w = await mount('/')
  const get = (selector: string) => w.document.querySelector<HTMLInputElement>(selector)!
  const key = get('#key')
  const marker = 'test-' + String(123456789)
  key.value = marker
  key.dispatchEvent(new w.Event('input'))
  get('#reveal').click()
  assert.equal(key.type, 'text')
  get('#reveal').click()
  assert.equal(key.type, 'password')
  for (const c of clients) {
    get('#client').value = c.slug
    get('#client').dispatchEvent(new w.Event('change'))
    const chosen = models.find((m) => m.id === get('#model').value)!
    assert(isCompatible(c, chosen))
    for (const btn of w.document.querySelectorAll<HTMLButtonElement>('[data-view]')) {
      btn.click()
      assert(!w.document.documentElement.outerHTML.includes(marker))
      if (btn.textContent === 'curl.exe') assert(get('pre').textContent!.includes('curl.exe'))
    }
    if (c.slug === 'claude-code') {
      get('#auth').value = 'bearer'
      get('#auth').dispatchEvent(new w.Event('change'))
      assert(get('pre').textContent!.includes('Bearer $env:CAPY_API_KEY'))
    }
  }
  assert.deepEqual(copied, [])
  get('[data-field="2"]').click()
  assert.deepEqual(copied, [marker])

  // Invalid paste must clear previous key so stale key cannot be copied accidentally
  const pasteEvt = new w.Event('paste', { cancelable: true }) as Event & {
    clipboardData?: { getData: (t: string) => string }
  }
  pasteEvt.clipboardData = { getData: () => 'bad\nkey' }
  key.dispatchEvent(pasteEvt)
  assert.equal(pasteEvt.defaultPrevented, true)
  assert.equal(key.value, '')
  get('[data-field="2"]').click()
  assert.equal(copied[copied.length - 1], 'YOUR_CAPY_API_KEY')

  key.value = 'bad;command'
  key.dispatchEvent(new w.Event('input'))
  assert(get('[data-field="2"]').disabled)
  assert.equal(w.localStorage.length + w.sessionStorage.length, 0)
  assert.equal(w.document.cookie, '')
  assert.equal(w.location.href, siteOrigin() + '/')
  assert.equal(send.mock.callCount(), 0)
  w.dispatchEvent(new w.Event('pagehide'))
  assert.equal(key.value, '')
  w.close()
})
test('built calculator updates the estimate and rejects invalid volumes', async () => {
  const w = await mount('/pricing/')
  const get = (id: string) => w.document.getElementById(id) as HTMLInputElement
  const update = (id: string, s: string) => {
    get(id).value = s
    get(id).dispatchEvent(new w.Event('input', { bubbles: true }))
  }
  update('in', '-1')
  assert.equal(get('estimate').textContent, '—')
  update('in', '0')
  update('out', '0')
  if (models[0].capyPricing.pricingStatus === 'pending_sync') {
    assert.equal(get('estimate').textContent, '$0.00')
    update('in', '5')
    update('factor', '0.5')
    assert.equal(get('estimate').textContent, '$5.00')
  } else if (
    models[0].capyPricing.pricingStatus === 'reference' &&
    models[0].capyPricing.comparable &&
    models[0].capyPricing.inputPer1MUsd !== null
  ) {
    assert.equal(get('estimate').textContent, '$0.00')
    update('in', '5')
    const expected = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 6,
    }).format(5 * models[0].capyPricing.inputPer1MUsd)
    assert.equal(get('estimate').textContent, expected)
  }
  w.close()
})
