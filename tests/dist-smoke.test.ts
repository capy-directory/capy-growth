import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { JSDOM } from 'jsdom'
import { inspectPage, paths, sitemap, verify } from '../scripts/verify-dist'
import {
  getCompatibleSetupPairs,
  isCompatible,
  defaultSetupPair,
  models,
  clients,
  catalog,
} from '../src/lib/data'
import { calculate, comparableFixed, estimateCatalogRange } from '../src/lib/cost-calculator'
import { siteBase, siteOrigin, withBase } from '../src/lib/url-safety'
import { load } from 'cheerio'
import { endpoints } from '../src/lib/config-builder'
import { StreamParser } from '../src/lib/sse-parser'

const base = siteBase()
const toDist = (file: string) => {
  const clean = file.startsWith(base + '/') ? file.slice(base.length) : file
  return clean.replace(/^\//, '')
}
const read = (file: string) => readFileSync(resolve('dist', toDist(file)), 'utf8')

test('exact HTML inventory, canonical and sitemap sets, JSON-LD, discovery, 404, robots and local assets', () => {
  verify()
  assert.deepEqual(sitemap(), new Set(paths))
  const index = read('sitemap-index.xml')
  const shard = new URL(load(index, { xml: true })('loc').first().text()).pathname
  for (const mutated of [
    read(shard).replace(siteOrigin(), siteOrigin() + '.invalid'),
    read(shard).replace(/<url>.*?<\/url>/, ''),
    read(shard).replace('</urlset>', `<url><loc>${siteOrigin()}${base}/extra/</loc></url></urlset>`),
    read(shard)
      .replace('<url><loc>', '<url><extra><loc>')
      .replace('</loc></url>', '</loc></extra></url>'),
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
    home.replaceAll(siteOrigin() + base + '/', siteOrigin() + '.invalid' + base + '/'),
  ])
    assert.throws(() => inspectPage(text, withBase('/')))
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

async function mount(relPath: string, scriptMatch?: RegExp) {
  const fullPath = withBase(relPath)
  const dom = new JSDOM(read(relPath + 'index.html'), { url: siteOrigin() + fullPath })
  const win = dom.window
  Object.assign(globalThis, { document: win.document, addEventListener: win.addEventListener.bind(win) })
  const scripts = Array.from(
    win.document.querySelectorAll<HTMLScriptElement>('script[type=module][src]'),
  )
  const target =
    (scriptMatch ? scripts.find((s) => scriptMatch.test(s.getAttribute('src') || '')) : scripts[0]) ??
    scripts[0]
  const src = target.getAttribute('src')!
  await import(pathToFileURL(resolve('dist', toDist(src))).href)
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
  const w = await mount('/', /QuickstartBuilder/)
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
    const preview = get('[data-wire-preview] code')
    assert.equal(get('pre'), get('[data-snippet] pre'))
    assert(!get('[data-wire-preview] pre'))
    const p = c.primaryProtocol
    for (const m of models.filter((m) => isCompatible(c, m))) {
      get('#model').value = m.id
      get('#model').dispatchEvent(new w.Event('change'))
      const wire = preview.textContent!
      assert(wire.startsWith('POST ' + endpoints[p] + '\n'))
      assert(wire.includes('"model":"' + m.requestedModel + '"'))
      assert(wire.endsWith('\n\n'))
      assert.match(
        wire,
        {
          'openai-chat': /data: \[DONE\]\n\n$/,
          'openai-responses': /event: response\.completed\ndata: \{.*\}\n\n$/,
          'anthropic-messages': /event: message_stop\ndata: \{"type":"message_stop"\}\n\n$/,
        }[p],
      )
      const parser = new StreamParser(p)
      parser.push(new TextEncoder().encode(wire.split('SSE · text/event-stream\n')[1]), 1)
      assert.equal(parser.finish().chars, 2)
    }
    if (p === 'anthropic-messages') assert(preview.textContent!.includes('x-api-key: YOUR_CAPY_API_KEY'))
    for (const btn of w.document.querySelectorAll<HTMLButtonElement>('[data-view]')) {
      btn.click()
      assert(!w.document.documentElement.outerHTML.includes(marker))
      if (btn.textContent === 'curl.exe') assert(get('pre').textContent!.includes('curl.exe'))
    }
    if (c.slug === 'claude-code') {
      get('#auth').value = 'bearer'
      get('#auth').dispatchEvent(new w.Event('change'))
      assert(get('pre').textContent!.includes('Bearer $env:CAPY_API_KEY'))
      assert(preview.textContent!.includes('Authorization: Bearer YOUR_CAPY_API_KEY'))
      assert(!preview.textContent!.includes('x-api-key:'))
    }
  }
  assert.deepEqual(copied, [])
  get('[data-field="2"]').click()
  assert.deepEqual(copied, [marker])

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
  assert.equal(w.location.href, siteOrigin() + withBase('/'))
  assert.equal(send.mock.callCount(), 0)
  w.dispatchEvent(new w.Event('pagehide'))
  assert.equal(key.value, '')
  w.close()
})

test('built calculator updates fixed and tiered range estimates and rejects invalid volumes', async () => {
  const w = await mount('/pricing/', /CostCalculator/)
  const get = (id: string) => w.document.getElementById(id) as HTMLInputElement
  const update = (id: string, s: string) => {
    get(id).value = s
    get(id).dispatchEvent(new w.Event('input', { bubbles: true }))
  }
  update('in', '-1')
  assert.equal(get('estimate').textContent, '—')
  update('in', '0')
  update('out', '0')
  assert.equal(get('estimate').textContent, '$0.00')
  const usd = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 6,
  })
  const firstId = get('plan').value
  const firstCat = catalog.find((c) => c.id === firstId)!
  const firstModel = models.find((m) => m.id === firstId)
  update('in', '5')
  if (firstModel && comparableFixed(firstCat, firstModel)) {
    const res = calculate(firstModel, 5, 0)
    assert.equal(get('estimate').textContent, usd.format(res.estimate!))
    if (res.difference === 0) {
      assert.equal(get('difference').textContent, '与官方标准档月费相同')
    } else {
      assert(get('difference').textContent!.includes(usd.format(Math.abs(res.difference!))))
    }
  } else {
    const r = estimateCatalogRange(firstCat, 5, 0)!
    assert.equal(
      get('estimate').textContent,
      r.isRange ? `${usd.format(r.min)} – ${usd.format(r.max)}` : usd.format(r.min),
    )
    assert.equal(get('difference').textContent, '')
  }
  // Tiered model shows clean min-max range instead of blank dash
  const tiered = catalog.find(
    (c) =>
      c.billing === 'tiered' &&
      !comparableFixed(
        c,
        models.find((m) => m.id === c.id),
      ) &&
      estimateCatalogRange(c, 10, 2)?.isRange,
  )!
  update('plan', tiered.id)
  update('in', '10')
  update('out', '2')
  const tieredRange = estimateCatalogRange(tiered, 10, 2)!
  assert.equal(get('estimate').textContent, `${usd.format(tieredRange.min)} – ${usd.format(tieredRange.max)}`)
  for (const model of models.filter((m) => {
    const cat = catalog.find((c) => c.id === m.id)
    return cat && !comparableFixed(cat, m)
  })) {
    update('plan', model.id)
    assert.equal(get('difference').textContent, '')
    assert.doesNotMatch(get('official').textContent!, /官方标准档月费|节省|每月省/)
    assert(get('basis').textContent!.includes(model.capyPricing.note))
  }
  w.close()
})
