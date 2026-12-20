import { ProbeFailure, type StreamParser } from './sse-parser'
import { errorCodes, type ErrorCode, type Metrics, type Result, type Snapshot } from './types'

export function metrics(
  start: number,
  { first, last, end, chars, tokens }: ReturnType<StreamParser['finish']>,
): Metrics {
  const totalMs = end - start,
    duration = last - first
  return {
    ttftMs: first - start,
    totalMs,
    outputTokens: tokens,
    e2eTps: tokens !== null && tokens > 0 && totalMs > 0 ? tokens / (totalMs / 1000) : null,
    genTps: tokens !== null && tokens > 1 && duration > 0 ? (tokens - 1) / (duration / 1000) : null,
    estimatedCharsPerSec: totalMs > 0 ? chars / (totalMs / 1000) : null,
  }
}
export function httpError(status: number): ErrorCode {
  if (status === 401 || status === 403) return 'AUTH_FAILED'
  return status === 429 ? 'RATE_LIMITED' : 'UPSTREAM_HTTP_ERROR'
}
export function errorCode(err: unknown): ErrorCode {
  if (err instanceof ProbeFailure && errorCodes.includes(err.code)) return err.code
  return err instanceof Error && ['TimeoutError', 'AbortError'].includes(err.name)
    ? 'TIMEOUT'
    : 'NETWORK_ERROR'
}
export function snapshot(results: Result[], previous: Snapshot, now: string): Snapshot {
  const successes = results.filter((r) => r.succeeded > 0).length
  if (!successes && previous.results.some((r) => r.succeeded > 0))
    return { ...previous, stale: true, lastAttemptAt: now }
  return {
    status: !successes ? 'unmeasured' : successes === results.length ? 'measured' : 'partial',
    stale: false,
    measuredAt: successes ? now : null,
    lastAttemptAt: now,
    results,
  }
}
