import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { paths } from './verify-dist'
import { siteOrigin, siteRoot } from '../src/lib/url-safety'

export const INDEXNOW_KEY = 'capyindexnow20261220docscapytop01'

export function buildIndexNowPayload(origin = siteOrigin()) {
  const host = new URL(origin).host
  const root = siteRoot(origin)
  const keyLocation = `${root}/${INDEXNOW_KEY}.txt`
  const urlList = paths.map((p) => `${origin}${p}`)
  return { host, key: INDEXNOW_KEY, keyLocation, urlList }
}

export async function submitIndexNow(dryRun = false, send = fetch) {
  const origin = siteOrigin()
  const keyFile = readFileSync(resolve(`public/${INDEXNOW_KEY}.txt`), 'utf8').trim()
  if (keyFile !== INDEXNOW_KEY) throw new Error('IndexNow key file mismatch')
  const payload = buildIndexNowPayload(origin)
  if (dryRun) {
    return { dryRun: true, submitted: payload.urlList.length, host: payload.host }
  }
  const res = await send('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  if (![200, 202].includes(res.status)) {
    throw new Error(`IndexNow rejected with HTTP ${res.status}`)
  }
  return { dryRun: false, status: res.status, submitted: payload.urlList.length, host: payload.host }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  submitIndexNow(process.argv.includes('--dry-run'))
    .then((r) => console.log(JSON.stringify(r)))
    .catch((err) => {
      console.error(err instanceof Error ? err.message : 'IndexNow submission failed')
      process.exitCode = 1
    })
}
