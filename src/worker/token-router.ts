// Standalone Cloudflare Worker attached strictly to routes:
//   capy.top/token
//   capy.top/token/*
// Never intercepts any other path on capy.top (main site stays 100% untouched).
const UPSTREAM = 'https://capy-growth.pages.dev'
const HTML_FRESH_MS = 5 * 60 * 1000 // 5 min fresh at edge
const HTML_STALE_SEC = 24 * 60 * 60 // 24 h stale-while-revalidate window at edge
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

function buildEdgeAndClientResponse(
  upstream: Response,
  stripped: string,
  cacheState: 'MISS' | 'HIT' | 'STALE',
): { edgeCopy: Response | null; clientResp: Response } {
  const respHeaders = new Headers(upstream.headers)
  rewriteLocation(respHeaders)

  const contentType = (respHeaders.get('content-type') || '').toLowerCase()
  const isHtml = contentType.includes('text/html')

  if (stripped.startsWith('/api/')) {
    respHeaders.set('cache-control', 'no-store')
    return {
      edgeCopy: null,
      clientResp: new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: respHeaders,
      }),
    }
  }

  const canCache = upstream.status === 200 && (isStaticAsset(stripped) || isHtml)
  if (!canCache) {
    respHeaders.set('x-token-cache', 'BYPASS')
    return {
      edgeCopy: null,
      clientResp: new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: respHeaders,
      }),
    }
  }

  // Strip Set-Cookie / Vary quirks so Cloudflare Edge Cache stores cleanly
  respHeaders.delete('set-cookie')
  respHeaders.set('x-capy-cached-at', String(Date.now()))

  let edgeCacheControl: string
  let clientCacheControl: string
  if (isImmutableAsset(stripped)) {
    edgeCacheControl = 'public, max-age=31536000, s-maxage=31536000, immutable'
    clientCacheControl = edgeCacheControl
  } else if (DISCOVERY_FILES.has(stripped)) {
    edgeCacheControl = DISCOVERY_CACHE_CONTROL
    clientCacheControl = edgeCacheControl
  } else if (isStaticAsset(stripped)) {
    edgeCacheControl = 'public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400'
    clientCacheControl = edgeCacheControl
  } else {
    edgeCacheControl = `public, max-age=60, s-maxage=${HTML_STALE_SEC}, stale-while-revalidate=600`
    clientCacheControl = 'public, max-age=60, stale-while-revalidate=600'
  }

  const [edgeStream, clientStream] = upstream.body ? upstream.body.tee() : [null, null]

  const edgeHeaders = new Headers(respHeaders)
  edgeHeaders.set('cache-control', edgeCacheControl)
  const edgeCopy = new Response(edgeStream, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: edgeHeaders,
  })

  const clientHeaders = new Headers(respHeaders)
  clientHeaders.set('cache-control', clientCacheControl)
  clientHeaders.set('x-token-cache', cacheState)
  const clientResp = new Response(clientStream, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: clientHeaders,
  })

  return { edgeCopy, clientResp }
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

    if (edgeCache && cacheKey) {
      const cached = await edgeCache.match(cacheKey)
      // Ignore discovery responses stored under the previous seven-day policy.
      if (
        cached &&
        (!DISCOVERY_FILES.has(stripped) ||
          cached.headers.get('cache-control') === DISCOVERY_CACHE_CONTROL)
      ) {
        const cachedAt = Number(cached.headers.get('x-capy-cached-at') || '0')
        const isHtml = (cached.headers.get('content-type') || '').toLowerCase().includes('text/html')
        const isStale = isHtml && cachedAt > 0 && Date.now() - cachedAt > HTML_FRESH_MS

        if (isStale && ctx) {
          ctx.waitUntil(
            (async () => {
              try {
                const fresh = await fetchUpstream(request, target.toString(), true)
                const { edgeCopy } = buildEdgeAndClientResponse(fresh, stripped, 'MISS')
                if (edgeCopy) await edgeCache.put(cacheKey, edgeCopy)
              } catch {
                // Keep serving cached copy on transient upstream error.
              }
            })(),
          )
        }

        const hitHeaders = new Headers(cached.headers)
        if (isHtml) hitHeaders.set('cache-control', 'public, max-age=60, stale-while-revalidate=600')
        hitHeaders.set('x-token-cache', isStale ? 'STALE' : 'HIT')
        return new Response(request.method === 'HEAD' ? null : cached.body, {
          status: cached.status,
          statusText: cached.statusText,
          headers: hitHeaders,
        })
      }
    }

    const upstream = await fetchUpstream(request, target.toString(), cacheable)
    const { edgeCopy, clientResp } = buildEdgeAndClientResponse(upstream, stripped, 'MISS')

    if (edgeCache && cacheKey && edgeCopy) {
      const putPromise = edgeCache.put(cacheKey, edgeCopy)
      if (ctx) ctx.waitUntil(putPromise)
      else await putPromise
    }

    if (request.method === 'HEAD') {
      return new Response(null, {
        status: clientResp.status,
        statusText: clientResp.statusText,
        headers: clientResp.headers,
      })
    }
    return clientResp
  },
}
