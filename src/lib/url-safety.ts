import site from '../../data/site.json'

export function siteBase(value = site.basePath || '/token') {
  const clean = value.replace(/\/+$/, '')
  if (!/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/i.test(clean)) throw new Error('Expected clean subpath base')
  return clean
}

export function siteOrigin(value = process.env.SITE_URL || site.defaultSiteUrl) {
  if (!/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::443)?\/?$/i.test(value))
    throw new Error('Expected a bare HTTPS origin')
  const url = new URL(value)
  if (['www.capy.top', 'api.capy.top'].includes(url.hostname))
    throw new Error('Use dedicated public host')
  return url.origin
}

export function siteRoot(origin = siteOrigin()) {
  return siteOrigin(origin) + siteBase()
}

export function withBase(path: string) {
  const base = siteBase()
  if (path === '/' || path === '') return base + '/'
  if (path.startsWith(base + '/')) return path
  return base + (path.startsWith('/') ? path : '/' + path)
}

export function apiOrigin(value = site.apiOrigin) {
  if (!/^https:\/\/api\.capy\.top(?::443)?\/?$/.test(value)) throw new Error('Invalid gateway')
  return new URL(value).origin
}

export function canonical(origin: string, path: string) {
  const baseOrigin = siteOrigin(origin)
  const target = new URL(path, baseOrigin)
  if (target.origin !== baseOrigin || target.pathname !== path || target.search || target.hash)
    throw new Error('Unsafe canonical path')
  return target.href
}

export function safeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  )
}
