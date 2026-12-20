import site from '../../data/site.json'

export function siteOrigin(value = process.env.SITE_URL || site.defaultSiteUrl) {
  if (!/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::443)?\/?$/i.test(value))
    throw new Error('Expected a bare HTTPS origin')
  const url = new URL(value)
  if (['capy.top', 'www.capy.top', 'api.capy.top'].includes(url.hostname))
    throw new Error('Use a dedicated docs host')
  return url.origin
}
export function apiOrigin(value = site.apiOrigin) {
  if (!/^https:\/\/api\.capy\.top(?::443)?\/?$/.test(value)) throw new Error('Invalid gateway')
  return new URL(value).origin
}
export function canonical(origin: string, path: string) {
  const target = new URL(path, siteOrigin(origin))
  if (target.origin !== siteOrigin(origin) || target.pathname !== path || target.search || target.hash)
    throw new Error('Unsafe canonical path')
  return target.href
}
export function safeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  )
}
