import { writeFile, rename } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { models } from '../src/lib/data'
import { apiOrigin } from '../src/lib/url-safety'
import { applyListing, applyPricing, semantic } from '../src/lib/pricing-sync-core'
import { validKey } from '../src/lib/config-builder'

export async function sync(env: NodeJS.ProcessEnv, send = fetch, save = saveModels) {
  const origin = apiOrigin()
  const { CAPY_ACCESS_TOKEN: token, CAPY_USER_ID: user, CAPY_API_KEY: key } = env
  if (!token && !user && !key) return { skipped: true, updated: false }
  async function get(path: string, credential: string, extra: Record<string, string> = {}) {
    if (!validKey(credential)) throw new Error('Bad credential')
    const res = await send(origin + path, {
      headers: { Authorization: 'Bearer ' + credential, ...extra },
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    })
    if (!res.ok || !/^application\/json\b/i.test(res.headers.get('content-type') ?? ''))
      throw new Error('Bad response')
    return res.json()
  }
  let next = models
  if (token || user) {
    if (!token || !user || !/^[1-9]\d*$/.test(user)) throw new Error('Incomplete credentials')
    next = applyPricing(
      next,
      await get('/api/pricing', token, { 'New-Api-User': user }),
      new Date().toISOString(),
      {
        confirmedUsd: env.CAPY_CONFIRMED_USD === 'true',
        confirmedPublicDefaultGroup: env.CAPY_CONFIRMED_PUBLIC_GROUP === 'true',
      },
    )
  }
  if (key) next = applyListing(next, await get('/v1/models', key))
  const updated = semantic(next) !== semantic(models)
  if (updated) await save(next)
  return { skipped: false, updated }
}
async function saveModels(next: typeof models) {
  const file = resolve('data/models.json')
  await writeFile(file + '.tmp', JSON.stringify(next, null, 2) + '\n')
  await rename(file + '.tmp', file)
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url)
  sync(process.env)
    .then((res) => console.log(res))
    .catch(() => {
      console.error('Sync rejected. Previous data retained.')
      if (process.argv.includes('--strict')) process.exitCode = 1
    })
