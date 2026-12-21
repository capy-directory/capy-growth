// Standalone Cloudflare Worker attached strictly to routes:
//   capy.top/token
//   capy.top/token/*
// Never intercepts any other path on capy.top (main site stays 100% untouched).
const UPSTREAM = 'https://capy-growth.pages.dev'
const HTML_EDGE_TTL_SEC = 300
const HTML_FRESH_MS = HTML_EDGE_TTL_SEC * 1000
const HTML_FALLBACK_MS = 3600 * 1000
const HTML_EDGE_CACHE_CONTROL = `public, max-age=60, s-maxage=${HTML_EDGE_TTL_SEC}`
const HTML_CLIENT_CACHE_CONTROL = 'public, max-age=60'
const DISCOVERY_CACHE_CONTROL = 'public, max-age=300'
const DISCOVERY_FILES = new Set([
  '/pricing.json',
  '/llms.txt',
  '/llms-full.txt',
  '/SKILL.md',
  '/.well-known/agent.json',
])

type WorkerCtx = { waitUntil(promise: Promise<unknown>): void }
type EdgeCacheStorage = CacheStorage & { default?: Cache }

function getEdgeCache(): Cache | null {
  try {
    return (caches as EdgeCacheStorage).default ?? null
  } catch {
    return null
  }
}

function isImmutableAsset(stripped: string): boolean {
  return stripped.startsWith('/_astro/')
}

function isStaticAsset(stripped: string): boolean {
  return (
    stripped.startsWith('/_astro/') ||
    stripped.startsWith('/fonts/') ||
    stripped.startsWith('/brand/') ||
    stripped === '/favicon.svg' ||
    stripped === '/robots.txt' ||
    stripped.startsWith('/sitemap-') ||
    DISCOVERY_FILES.has(stripped) ||
    stripped.startsWith('/.well-known/')
  )
}

function rewriteLocation(respHeaders: Headers): void {
  const loc = respHeaders.get('location')
  if (!loc) return
  if (loc.startsWith(UPSTREAM)) {
    respHeaders.set('location', 'https://capy.top/token' + loc.slice(UPSTREAM.length))
  } else if (loc.startsWith('/') && !loc.startsWith('/token/')) {
    respHeaders.set('location', '/token' + loc)
  }
}

async function fetchUpstream(
  request: Request,
  targetUrl: string,
  cacheable: boolean,
): Promise<Response> {
  const headers = new Headers()
  if (cacheable) {
    const accept = request.headers.get('accept')
    if (accept) headers.set('accept', accept)
    headers.set('user-agent', request.headers.get('user-agent') || 'capy-token-router')
  } else {
    request.headers.forEach((value, key) => headers.set(key, value))
    const clientIp = request.headers.get('cf-connecting-ip')
    if (clientIp) headers.set('x-real-client-ip', clientIp)
    headers.set('x-forwarded-host', new URL(request.url).host)
  }

  const init: RequestInit = {
    method: cacheable ? 'GET' : request.method,
    headers,
    redirect: 'manual',
  }
  if (!cacheable && request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body
  }

  return fetch(targetUrl, init)
}

function isHtml(response: Response): boolean {
  return response.headers.get('content-type')?.toLowerCase().includes('text/html') ?? false
}

function cacheControls(response: Response, stripped: string) {
  if (response.status !== 200) return null
  if (isHtml(response)) return { edge: HTML_EDGE_CACHE_CONTROL, client: HTML_CLIENT_CACHE_CONTROL }

  let policy: string
  if (isImmutableAsset(stripped)) {
    policy = 'public, max-age=31536000, s-maxage=31536000, immutable'
  } else if (DISCOVERY_FILES.has(stripped)) {
    policy = DISCOVERY_CACHE_CONTROL
  } else if (isStaticAsset(stripped)) {
    policy = 'public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400'
  } else {
    return null
  }
  return { edge: policy, client: policy }
}

function discardBody(response: Response): void {
  // A tee branch's cancellation can wait for its sibling to finish reading.
  void response.body?.cancel().catch(() => {})
}

function cachedResponse(cached: Response, head: boolean, state: 'HIT' | 'STALE'): Response {
  const headers = new Headers(cached.headers)
  if (isHtml(cached)) headers.set('cache-control', HTML_CLIENT_CACHE_CONTROL)
  headers.set('x-token-cache', state)
  if (head) discardBody(cached)
  return new Response(head ? null : cached.body, {
    status: cached.status,
    statusText: cached.statusText,
    headers,
  })
}

function htmlAgeMs(cached: Response): number {
  const cachedAt = Number(cached.headers.get('x-capy-cached-at'))
  const age = Date.now() - cachedAt
  return cachedAt > 0 && age >= 0 ? age : Infinity
}

export default {
  async fetch(request: Request, _env?: unknown, ctx?: WorkerCtx): Promise<Response> {
    const url = new URL(request.url)

    // Serve /token, /token/, and legacy /token/?card=1 directly with HTTP 200 (zero redirect hops).
    const stripped =
      url.pathname === '/token'
        ? '/'
        : url.pathname.startsWith('/token/')
          ? url.pathname.slice('/token'.length) || '/'
          : url.pathname

    const cleanSearch = url.searchParams.has('card') ? '' : url.search
    const target = new URL(stripped + cleanSearch, UPSTREAM)
    const isRead = request.method === 'GET' || request.method === 'HEAD'
    const cacheable = isRead && !stripped.startsWith('/api/')
    const edgeCache = cacheable ? getEdgeCache() : null
    const cacheKey = cacheable
      ? new Request(`https://capy.top/token${stripped}${cleanSearch}`, { method: 'GET' })
      : null

    const head = request.method === 'HEAD'
    let stale: Response | undefined
    if (edgeCache && cacheKey) {
      const cached = await edgeCache.match(cacheKey)
      if (cached) {
        const policy = cached.headers.get('cache-control')
        if (isHtml(cached)) {
          // Legacy HTML must never be served, even during an upstream outage.
          if (policy === HTML_EDGE_CACHE_CONTROL) {
            const age = htmlAgeMs(cached)
            if (age <= HTML_FRESH_MS) return cachedResponse(cached, head, 'HIT')
            if (age <= HTML_FALLBACK_MS) stale = cached
          }
        } else if (!DISCOVERY_FILES.has(stripped) || policy === DISCOVERY_CACHE_CONTROL) {
          return cachedResponse(cached, head, 'HIT')
        }
        if (!stale) discardBody(cached)
      }
    }

    // Recheck the age after the fetch so a slow origin cannot extend the fallback window.
    let upstream: Response
    try {
      upstream = await fetchUpstream(request, target.toString(), cacheable)
    } catch (error) {
      if (stale && htmlAgeMs(stale) <= HTML_FALLBACK_MS) return cachedResponse(stale, head, 'STALE')
      if (stale) discardBody(stale)
      throw error
    }
    if (stale) {
      if (upstream.status >= 500 && htmlAgeMs(stale) <= HTML_FALLBACK_MS) {
        discardBody(upstream)
        return cachedResponse(stale, head, 'STALE')
      }
      discardBody(stale)
    }

    const headers = new Headers(upstream.headers)
    rewriteLocation(headers)
    const controls = cacheable && cacheControls(upstream, stripped)
    if (stripped.startsWith('/api/')) {
      headers.set('cache-control', 'no-store')
    } else if (!controls) {
      headers.set('x-token-cache', 'BYPASS')
    } else {
      headers.delete('set-cookie')
      headers.set('x-capy-cached-at', String(Date.now()))
      if (edgeCache && cacheKey) {
        headers.set('cache-control', controls.edge)
        // HEAD can hand the entire GET body to the cache. Only split when both copies are read.
        const edgeBody = head ? upstream.body : upstream.clone().body
        const putPromise = edgeCache.put(cacheKey, new Response(edgeBody, { headers }))
        if (ctx) ctx.waitUntil(putPromise)
        else await putPromise
      }
      headers.set('cache-control', controls.client)
      headers.set('x-token-cache', 'MISS')
    }

    if (head && !(controls && edgeCache && cacheKey)) discardBody(upstream)
    return new Response(head ? null : upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    })
  },
}
