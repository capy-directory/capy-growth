import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { load } from 'cheerio'
import { JSDOM } from 'jsdom'
import { getCompatibleSetupPairs, errors, clients, models } from '../src/lib/data'
import { siteBase, siteOrigin, siteRoot, withBase, safeJsonLd, canonical } from '../src/lib/url-safety'
import { renderAgents } from '../src/lib/agent-render'
import { buildConfig } from '../src/lib/config-builder'

const SITEMAP_NS = 'http://www.sitemaps.org/schemas/sitemap/0.9'
const base = siteBase()

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new assert.AssertionError({ message })
}

export const relPaths = [
  '/',
  '/setup/',
  '/pricing/',
  '/status/',
  '/fix/',
  '/enterprise/',
  '/aff/',
  ...getCompatibleSetupPairs().map((p) => p.path),
  ...errors.map((e) => '/fix/' + e.slug + '/'),
]
export const paths = relPaths.map((p) => withBase(p))

function toDistRel(urlPath: string) {
  const stripped = urlPath.startsWith(base + '/')
    ? urlPath.slice(base.length)
    : urlPath === base
      ? '/'
      : urlPath
  return stripped.replace(/^\//, '')
}

const read = (filePath: string) => readFileSync(join('dist', toDistRel(filePath)), 'utf8')
const origin = siteOrigin()

function checkedUrl(raw: string) {
  const url = new URL(raw)
  check(
    url.origin === origin && raw === canonical(origin, url.pathname),
    'Wrong host or noncanonical URL: ' + raw,
  )
  return url.pathname
}

export function sitemap(readFile = read) {
  function locations(file: string, index: boolean) {
    const xml = readFile(file)
    const { window } = new JSDOM(xml, { contentType: 'application/xml' })
    try {
      const root = window.document.documentElement
      assert.equal(root.namespaceURI, SITEMAP_NS)
      assert.equal(root.localName, index ? 'sitemapindex' : 'urlset')
      check(root.children.length > 0, 'Empty sitemap XML')
      return Array.from(root.children, (entry) => {
        assert.equal(entry.namespaceURI, SITEMAP_NS)
        assert.equal(entry.localName, index ? 'sitemap' : 'url')
        const directLocs = Array.from(entry.children).filter(
          (child) => child.namespaceURI === SITEMAP_NS && child.localName === 'loc',
        )
        const allLocs = entry.getElementsByTagNameNS('*', 'loc')
        assert.equal(directLocs.length, 1, 'Expected single direct <loc> child in sitemap namespace')
        assert.equal(allLocs.length, 1, 'Unexpected nested or foreign-namespace <loc>')
        return checkedUrl(directLocs[0].textContent!)
      })
    } finally {
      window.close()
    }
  }
  const pages = locations('sitemap-index.xml', true).flatMap((path) => {
    check(new RegExp(`^${base}/sitemap-\\d+\\.xml$`).test(path), 'Unexpected sitemap shard path: ' + path)
    return locations(toDistRel(path), false)
  })
  assert.equal(new Set(pages).size, pages.length, 'Duplicate sitemap entries')
  return new Set(pages)
}

export function inspectPage(raw: string, path: string) {
  const $ = load(raw)
  assert.equal($('base').length, 0, path + ' must not contain <base>')
  for (const selector of [
    'title',
    'meta[name=description]',
    'link[rel=canonical]',
    'script[type="application/ld+json"]',
  ])
    assert.equal($(selector).length, 1, path + ' ' + selector)
  const title = $('title').text().trim(),
    description = $('meta[name=description]').attr('content')?.trim()
  const href = $('link[rel=canonical]').attr('href')!
  check(title && description && checkedUrl(href) === path, 'Invalid title/description/canonical on ' + path)
  const json = $('script[type="application/ld+json"]').text()
  const ld = JSON.parse(json)
  check(
    json === safeJsonLd(ld) && ld.url === href && ld.description === description && Boolean(ld.name.trim()),
    'Invalid JSON-LD metadata on ' + path,
  )

  const robotDirectives = $('meta')
    .toArray()
    .filter((el) => {
      const name = ($(el).attr('name') ?? '').trim().toLowerCase()
      return name === 'robots' || name === 'googlebot'
    })
    .flatMap((el) =>
      ($(el).attr('content') ?? '')
        .toLowerCase()
        .split(/[\s,;]+/)
        .filter(Boolean),
    )
  const hasNoindex = robotDirectives.includes('noindex') || robotDirectives.includes('none')
  assert.equal(hasNoindex, path === withBase('/404.html'), path + ' robots directive mismatch')

  assert.doesNotMatch(raw, /fonts\.(?:googleapis|gstatic)\.com|cherrystudio:\/\//i)
  assert.equal(raw.match(/<\/script\s*>/gi)?.length, $('script').length)

  const astroSrcRe = new RegExp(`^${base}/_astro/[A-Za-z0-9._-]+\\.js$`)
  let inlineCopyModules = 0
  $('script').each((_, el) => {
    const type = ($(el).attr('type') ?? '').trim().toLowerCase()
    const src = $(el).attr('src')
    const body = $(el).text().trim()
    if (type === 'application/ld+json') {
      check(!src, 'JSON-LD script must not have src')
      return
    }
    if (type === 'module' && !!src && astroSrcRe.test(src) && body === '') {
      return
    }
    const codeBlockExact =
      /^for\(const ([a-z]) of document\.querySelectorAll\("\[data-snippet\]"\)\)\{const ([a-z])=\1\.querySelector\("button"\);\2\.onclick=async\(\)=>\{try\{await navigator\.clipboard\.writeText\(\1\.querySelector\("code"\)\.textContent\),\2\.textContent="已复制"\}catch\{\2\.textContent="请手动复制"\}setTimeout\(\(\)=>\2\.textContent="复制",1800\)\}\}$/
    const match = body.match(codeBlockExact)
    const isCodeBlockInline =
      type === 'module' &&
      !src &&
      $('[data-snippet]').length > 0 &&
      !!match &&
      match[1] !== match[2]
    check(isCodeBlockInline && ++inlineCopyModules === 1, `Disallowed script element on ${path}`)
  })

  $('script[src],link[rel=stylesheet],img').each((_, el) => {
    const src = $(el).attr('src') || $(el).attr('href')!
    check(src.startsWith(base + '/'), 'Non-local or unprefixed asset: ' + src)
    check(read(src).length > 0, 'Empty local asset: ' + src)
  })
  return { title, description, $ }
}

export function verify() {
  const files = readdirSync('dist', { recursive: true, encoding: 'utf8' }).map((f) =>
    f.replaceAll('\\', '/'),
  )
  const expected = new Set([...relPaths.map((p) => p.slice(1) + 'index.html'), '404.html'])
  assert.deepEqual(new Set(files.filter((f) => f.endsWith('.html'))), expected)
  const urls = new Set<string>(),
    titles = new Set<string>(),
    descriptions = new Set<string>()
  for (const path of [...paths, withBase('/404.html')]) {
    const distFile =
      path === withBase('/')
        ? 'index.html'
        : path === withBase('/404.html')
          ? '404.html'
          : toDistRel(path) + 'index.html'
    const { title, description, $ } = inspectPage(read(distFile), path)
    check(!titles.has(title) && !descriptions.has(description), 'Duplicated page metadata on ' + path)
    titles.add(title)
    descriptions.add(description)
    if (path !== withBase('/404.html')) urls.add(checkedUrl($('link[rel=canonical]').attr('href')!))
    $('a[href^="/"]').each((_, a) => {
      const href = $(a).attr('href')!
      check(href.startsWith(base + '/'), 'Local link missing base path: ' + href)
      const rel = toDistRel(href)
      check(
        files.includes(rel + (href.endsWith('/') ? 'index.html' : '')),
        'Broken local link ' + href,
      )
    })
    const pair = getCompatibleSetupPairs().find((p) => withBase(p.path) === path)
    if (pair) {
      const cfg = buildConfig(pair.client, pair.model)
      check(
        $('details').text().includes(cfg.curl) && $('details').text().includes(cfg.curlPS),
        'Missing curl verification snippet',
      )
    }
  }
  for (const file of files.filter((f) => /\.(css|js)$/.test(f)))
    assert.doesNotMatch(read(file), /fonts\.(?:googleapis|gstatic)\.com/i)
  assert.deepEqual(sitemap(), urls)
  assert.equal(
    read('robots.txt').trim(),
    `User-agent: *\nAllow: /\nSitemap: ${siteRoot(origin)}/sitemap-index.xml`,
  )
  for (const [name, content] of Object.entries(renderAgents(origin, models, clients))) {
    check(read(name) === content && Boolean(content.trim()), 'Discovery file mismatch: ' + name)
    if (name.endsWith('.json')) JSON.parse(content)
  }
  console.log(`Verified ${urls.size} canonical URLs, 404, robots, sitemap and discovery files`)
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) verify()
