import { readFile, writeFile, rename } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  PROVIDER_SOURCES,
  computeNextHotSnapshot,
  parseStatuspageSummary,
  type HotEventItem,
  type HotEventSnapshot,
} from '../src/lib/hot-events-core'

export async function monitorHotEvents(dryRun = false, send = fetch) {
  const file = resolve('data/hot-events.latest.json')
  const previous = JSON.parse(await readFile(file, 'utf8')) as HotEventSnapshot
  if (dryRun) {
    return {
      dryRun: true,
      sources: PROVIDER_SOURCES.map((s) => s.id),
      previousAlerts: previous.activeAlerts,
    }
  }
  const events: HotEventItem[] = []
  for (const source of PROVIDER_SOURCES) {
    try {
      const res = await send(source.statusApiUrl, {
        headers: { accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      events.push(parseStatuspageSummary(source, await res.json()))
    } catch {
      events.push({
        providerId: source.id,
        providerName: source.name,
        indicator: 'unreachable',
        description: '本次探针无法访问官方状态页',
        activeIncidentCount: 0,
        topIncidentTitle: null,
        alertRecommended: false,
        fixSlug: source.fixSlug,
        recommendedSetupPath: source.recommendedSetupPath,
        reachable: false,
      })
    }
  }
  const next = computeNextHotSnapshot(events, previous, new Date().toISOString())
  await writeFile(file + '.tmp', JSON.stringify(next, null, 2) + '\n')
  await rename(file + '.tmp', file)
  return next
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  monitorHotEvents(process.argv.includes('--dry-run'))
    .then((res) => console.log(JSON.stringify(res, null, 2)))
    .catch((err) => {
      console.error(err instanceof Error ? err.message : 'Hot-event monitor failed')
      process.exitCode = 1
    })
}
