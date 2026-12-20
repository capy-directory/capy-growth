import { readFile, writeFile, rename } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { benchmarks, models } from '../src/lib/data'
import { apiOrigin } from '../src/lib/url-safety'
import { requestBody, endpoints, headers, validKey } from '../src/lib/config-builder'
import { snapshot, metrics, errorCode, httpError } from '../src/lib/benchmark-core'
import { StreamParser, ProbeFailure } from '../src/lib/sse-parser'
import type { Model, Result, Auth, Snapshot } from '../src/lib/types'

export async function probe(model: Model, key: string, auth: Auth, send = fetch): Promise<Result> {
  const protocol = model.protocols[0]
  const base = { model: model.id, protocol, attempted: 1 }
  try {
    if (!Object.hasOwn(endpoints, protocol)) throw new ProbeFailure('UNSUPPORTED_PROTOCOL')
    const url = apiOrigin() + endpoints[protocol]
    const init: RequestInit = {
      method: 'POST',
      redirect: 'error',
      headers: headers(protocol, key, auth),
      body: JSON.stringify(requestBody(model, protocol)),
      signal: AbortSignal.timeout(45000),
    }
    const parser = new StreamParser(protocol)
    const start = performance.now()
    const response = await send(url, init)
    if (!response.ok) throw new ProbeFailure(httpError(response.status))
    if (!response.body || !/^text\/event-stream\b/i.test(response.headers.get('content-type') ?? ''))
      throw new ProbeFailure('INVALID_RESPONSE')
    const reader = response.body.getReader()
    try {
      while (parser.end === null) {
        const { value, done } = await reader.read()
        if (done) break
        parser.push(value, performance.now())
      }
    } finally {
      void reader.cancel().catch(() => {})
    }
    return {
      ...base,
      succeeded: 1,
      failed: 0,
      errorCode: null,
      metrics: metrics(start, parser.finish()),
    }
  } catch (err) {
    return { ...base, succeeded: 0, failed: 1, errorCode: errorCode(err), metrics: null }
  }
}
export interface BenchmarkOptions {
  strict?: boolean
  env?: NodeJS.ProcessEnv
  previous?: Snapshot
}
export async function runBenchmark(
  dry: boolean,
  send = fetch,
  write = writeFile,
  options: BenchmarkOptions = {},
) {
  const planned = models.filter((m) => m.benchmarkEnabled)
  if (dry) {
    for (const m of planned) requestBody(m, m.protocols[0])
    return { planned: planned.length, dryRun: true }
  }
  const env = options.env ?? process.env
  const key = env.CAPY_API_KEY
  if (!key || !validKey(key)) throw new Error('Missing or invalid credential')
  const auth = env.CAPY_ANTHROPIC_AUTH === 'bearer' ? 'bearer' : 'x-api-key'
  const results: Result[] = []
  for (const m of planned) results.push(await probe(m, key, auth, send))
  const succeeded = results.filter((r) => r.succeeded > 0).length
  const failed = results.length - succeeded
  const authFailed = results.filter((r) => r.errorCode === 'AUTH_FAILED').length
  const prev = options.previous ?? benchmarks
  const next = snapshot(results, prev, new Date().toISOString())
  if (write === writeFile) {
    const file = resolve('data/benchmarks.latest.json')
    const content = JSON.stringify(next, null, 2) + '\n'
    if (content !== (await readFile(file, 'utf8'))) {
      await write(file + '.tmp', content)
      await rename(file + '.tmp', file)
    }
  } else {
    await write('data/benchmarks.latest.json', JSON.stringify(next, null, 2) + '\n')
  }
  const summary = {
    planned: planned.length,
    succeeded,
    failed,
    authFailed,
    status: next.status,
    stale: next.stale,
  }
  if (options.strict && (authFailed > 0 || (planned.length > 0 && succeeded === 0))) {
    const err = new Error(
      `Benchmark strict gate failed: authFailed=${authFailed}, failed=${failed}/${planned.length}`,
    )
    ;(err as Error & { summary?: typeof summary }).summary = summary
    throw err
  }
  return summary
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url)
  runBenchmark(process.argv.includes('--dry-run'), fetch, writeFile, {
    strict: process.argv.includes('--strict'),
  })
    .then(console.log)
    .catch((err) => {
      console.error(
        err instanceof Error && err.message.startsWith('Benchmark strict gate failed:')
          ? err.message
          : 'Benchmark failed. Check credentials and snapshot permissions.',
      )
      process.exitCode = 1
    })
