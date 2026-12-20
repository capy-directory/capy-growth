// Standalone Cloudflare Worker attached strictly to routes:
//   capy.top/token
//   capy.top/token/*
// Never intercepts any other path on capy.top (main site stays 100% untouched).
const UPSTREAM = 'https://capy-growth.pages.dev'

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

    // Eliminate legacy ?card=1 query parameter cleanly
    if ((url.pathname === '/token' || url.pathname === '/token/') && url.searchParams.has('card')) {
      return Response.redirect('https://capy.top/token/', 301)
    }

    // Map /token or /token/* -> upstream /*
    const stripped =
      url.pathname === '/token'
        ? '/'
        : url.pathname.startsWith('/token/')
          ? url.pathname.slice('/token'.length) || '/'
          : url.pathname

    const target = new URL(stripped + url.search, UPSTREAM)
    const headers = new Headers(request.headers)
    const clientIp = request.headers.get('cf-connecting-ip')
    if (clientIp) headers.set('x-real-client-ip', clientIp)
    headers.set('x-forwarded-host', url.host)

    const init: RequestInit = {
      method: request.method,
      headers,
      redirect: 'manual',
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body
    }

    const upstream = await fetch(target.toString(), init)
    const respHeaders = new Headers(upstream.headers)

    // Rewrite any root-relative upstream redirects to stay under /token/
    const loc = respHeaders.get('location')
    if (loc) {
      if (loc.startsWith(UPSTREAM)) {
        respHeaders.set('location', 'https://capy.top/token' + loc.slice(UPSTREAM.length))
      } else if (loc.startsWith('/') && !loc.startsWith('/token/')) {
        respHeaders.set('location', '/token' + loc)
      }
    }

    if (stripped.startsWith('/api/')) {
      respHeaders.set('cache-control', 'no-store')
    } else if (stripped.startsWith('/_astro/')) {
      respHeaders.set('cache-control', 'public, max-age=86400, immutable')
    } else if (upstream.ok && (respHeaders.get('content-type') || '').includes('text/html')) {
      respHeaders.set('cache-control', 'public, max-age=300, stale-while-revalidate=3600')
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: respHeaders,
    })
  },
}
