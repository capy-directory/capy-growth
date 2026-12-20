import { test } from 'node:test'
import assert from 'node:assert/strict'
import { StreamParser, ProbeFailure } from '../src/lib/sse-parser'
import { metrics, snapshot, errorCode, httpError } from '../src/lib/benchmark-core'
import { probe, runBenchmark } from '../scripts/run-benchmark'
import { models } from '../src/lib/data'
import type { ApiProtocol, Snapshot, Result } from '../src/lib/types'
const bytes = (s: string) => new TextEncoder().encode(s)
const event = (v: unknown) => 'data: ' + JSON.stringify(v) + '\n\n'
const chat = (content: string) => event({ choices: [{ delta: { content } }] })
const streams: Record<ApiProtocol, string[]> = {
  'openai-chat': [
    event({ choices: [{ delta: { role: 'assistant', content: '', tool_calls: [{}] } }] }),
    'data: {"choices":\ndata: [{"delta":{"content":"水"}}]}\n\n',
    chat('豚') + event({ choices: [], usage: { completion_tokens: 5 } }),
    'data: [DONE]\n\n',
  ],
  'openai-responses': [
    event({ type: 'response.function_call_arguments.delta', delta: 'skip' }),
    'event: response.output_text.delta\ndata: {"delta":"水"}\n\n',
    event({ type: 'response.output_text.delta', delta: '豚' }),
    event({ type: 'response.completed', response: { usage: { output_tokens: 5 } } }),
  ],
  'anthropic-messages': [
    event({ type: 'content_block_delta', delta: { type: 'thinking_delta', text: 'skip' } }),
    event({ type: 'content_block_delta', delta: { type: 'text_delta', text: '水' } }),
    event({ type: 'content_block_delta', delta: { type: 'text_delta', text: '豚' } }) +
      event({ type: 'message_delta', usage: { output_tokens: 3 } }) +
      event({ type: 'message_delta', usage: { output_tokens: 5 } }),
    'event: message_stop\ndata: {}\n\n',
  ],
}
for (const p of Object.keys(streams) as ApiProtocol[]) {
  const [noise, a, b, end] = streams[p]
  test(p + ' ignores nontext; UTF-8 bytewise, CRLF, multiline, cumulative usage and timing', () => {
    const parser = new StreamParser(p)
    parser.push(bytes(': ping\r\n\r\n' + noise), 1)
    assert.equal(parser.first, null)
    for (const byte of bytes(a.replaceAll('\n', '\r\n'))) parser.push(Uint8Array.of(byte), 100)
    parser.push(bytes(b), 500)
    parser.push(bytes(end), 1000)
    assert.deepEqual(metrics(0, parser.finish()), {
      ttftMs: 100,
      totalMs: 1000,
      outputTokens: 5,
      e2eTps: 5,
      genTps: 10,
      estimatedCharsPerSec: 2,
    })
  })
  test(p + ' multi-event chunk, EOF without completion, missing text and HTTP 200 errors', () => {
    const parse = (s: string) => {
      const parser = new StreamParser(p)
      parser.push(bytes(s), 100)
      return parser.finish()
    }
    assert.equal(metrics(1, parse(noise + a + b + end)).genTps, null)
    assert.throws(() => parse(a + b), /TRUNCATED_STREAM/)
    assert.throws(() => parse(noise + end), /INVALID_RESPONSE/)
    for (const err of [
      'event: error\ndata: {}\n\n',
      event({ error: { message: 'private' } }),
      event({ type: 'response.failed' }),
      event({ type: 'response.incomplete' }),
    ])
      assert.throws(() => parse(a + err + end), /STREAM_ERROR/)
  })
}
test('no invented throughput for missing, zero or corrupted final usage', () => {
  const parser = new StreamParser('openai-chat')
  parser.push(bytes(chat('好') + 'data: [DONE]\n\n'), 20)
  assert.equal(metrics(0, parser.finish()).e2eTps, null)
  assert.equal(metrics(20, { ...parser.finish(), tokens: 3 }).e2eTps, null)
  assert.equal(metrics(0, { ...parser.finish(), tokens: 1 }).genTps, null)
  assert.equal(metrics(0, { ...parser.finish(), tokens: 0 }).e2eTps, null)

  // Malformed or zero final usage must reset any intermediate token value to null
  const corrupted = new StreamParser('anthropic-messages')
  corrupted.push(
    bytes(
      event({ type: 'content_block_delta', delta: { type: 'text_delta', text: '水' } }) +
        event({ type: 'message_delta', usage: { output_tokens: 4 } }) +
        event({ type: 'message_delta', usage: { output_tokens: -1 } }) +
        'event: message_stop\ndata: {}\n\n',
    ),
    50,
  )
  assert.equal(corrupted.finish().tokens, null)

  const zeroFinal = new StreamParser('openai-chat')
  zeroFinal.push(
    bytes(chat('水') + event({ choices: [], usage: { completion_tokens: 0 } }) + 'data: [DONE]\n\n'),
    50,
  )
  assert.equal(zeroFinal.finish().tokens, null)
  assert.equal(metrics(0, zeroFinal.finish()).e2eTps, null)

  // Final frame usage: null or {} must clear any previously observed intermediate token count across all 3 protocols
  for (const [proto, seq] of [
    [
      'openai-chat',
      chat('水') +
        event({ choices: [], usage: { completion_tokens: 5 } }) +
        event({ choices: [], usage: null }) +
        'data: [DONE]\n\n',
    ],
    [
      'openai-chat',
      chat('水') +
        event({ choices: [], usage: { completion_tokens: 5 } }) +
        event({ choices: [], usage: {} }) +
        'data: [DONE]\n\n',
    ],
    [
      'anthropic-messages',
      event({ type: 'content_block_delta', delta: { type: 'text_delta', text: '水' } }) +
        event({ type: 'message_delta', usage: { output_tokens: 5 } }) +
        event({ type: 'message_delta', usage: null }) +
        'event: message_stop\ndata: {}\n\n',
    ],
    [
      'anthropic-messages',
      event({ type: 'content_block_delta', delta: { type: 'text_delta', text: '水' } }) +
        event({ type: 'message_delta', usage: { output_tokens: 5 } }) +
        event({ type: 'message_delta', usage: {} }) +
        'event: message_stop\ndata: {}\n\n',
    ],
    [
      'anthropic-messages',
      event({ type: 'content_block_delta', delta: { type: 'text_delta', text: '水' } }) +
        event({ type: 'message_delta', usage: { output_tokens: 5 } }) +
        'event: message_stop\ndata: {"type":"message_stop","usage":null}\n\n',
    ],
    [
      'anthropic-messages',
      event({ type: 'content_block_delta', delta: { type: 'text_delta', text: '水' } }) +
        event({ type: 'message_delta', usage: { output_tokens: 5 } }) +
        'event: message_stop\ndata: {"type":"message_stop","usage":{}}\n\n',
    ],
    [
      'openai-responses',
      event({ type: 'response.output_text.delta', delta: '水' }) +
        event({ type: 'response.completed', response: { usage: null } }),
    ],
    [
      'openai-responses',
      event({ type: 'response.output_text.delta', delta: '水' }) +
        event({ type: 'response.completed', response: { usage: {} } }),
    ],
  ] as const) {
    const p = new StreamParser(proto)
    p.push(bytes(seq), 50)
    assert.equal(p.finish().tokens, null)
    assert.equal(metrics(0, p.finish()).e2eTps, null)
  }

  // HTTP 200 SSE embedded auth errors (nested, numeric code, standalone top-level) must map to AUTH_FAILED
  for (const errFrame of [
    'event: error\n' + event({ type: 'error', error: { type: 'authentication_error', message: 'bad key' } }),
    event({ error: { type: 'permission_error', message: 'denied' } }),
    event({ error: { code: 'invalid_api_key', message: 'bad' } }),
    event({ error: { code: 401, message: 'unauthorized' } }),
    event({ code: 403, message: 'forbidden' }),
    event({ type: 'authentication_error', message: 'top-level auth error' }),
  ]) {
    const p = new StreamParser('anthropic-messages')
    assert.throws(() => p.push(bytes(errFrame), 10), /AUTH_FAILED/)
  }
})
test('status transitions preserve stale valid snapshot on total failure', () => {
  const initial: Snapshot = {
    status: 'unmeasured',
    measuredAt: null,
    lastAttemptAt: null,
    stale: false,
    results: [],
  }
  const bad: Result = {
    model: 'a',
    protocol: 'openai-chat',
    attempted: 1,
    succeeded: 0,
    failed: 1,
    errorCode: 'TIMEOUT',
    metrics: null,
  }
  const good: Result = {
    ...bad,
    model: 'b',
    succeeded: 1,
    failed: 0,
    errorCode: null,
    metrics: metrics(0, { first: 1, last: 2, end: 3, chars: 2, tokens: 2 }),
  }
  const prior = snapshot([good], initial, 'then')
  assert.equal(prior.status, 'measured')
  assert.equal(snapshot([bad], initial, 'now').status, 'unmeasured')
  assert.equal(snapshot([good, bad], prior, 'now').status, 'partial')
  assert.deepEqual(snapshot([bad], prior, 'now'), { ...prior, stale: true, lastAttemptAt: 'now' })
})
test('probe rejects redirects, invalid streams, HTTP failures and timeouts without persisting private text', async () => {
  const privateText = 'private-error-body'
  for (const [status, code] of [
    [401, 'AUTH_FAILED'],
    [403, 'AUTH_FAILED'],
    [429, 'RATE_LIMITED'],
    [503, 'UPSTREAM_HTTP_ERROR'],
  ] as const)
    assert.equal(httpError(status), code)
  assert.equal(errorCode(new ProbeFailure('STREAM_ERROR')), 'STREAM_ERROR')
  for (const [send, code] of [
    [async () => new Response(privateText, { status: 429 }), 'RATE_LIMITED'],
    [async () => new Response(privateText), 'INVALID_RESPONSE'],
    [
      async () => {
        throw new DOMException(privateText, 'TimeoutError')
      },
      'TIMEOUT',
    ],
    [
      async () => {
        throw new Error(privateText)
      },
      'NETWORK_ERROR',
    ],
  ] as const) {
    const result = await probe(models[0], 'placeholder', 'bearer', send)
    assert.equal(result.errorCode, code)
    assert(!JSON.stringify(result).includes(privateText))
  }
  for (const m of models) {
    const p = m.protocols[0]
    const r = await probe(m, 'placeholder', 'bearer', async (url, init) => {
      assert.equal(new URL(String(url)).origin, 'https://api.capy.top')
      assert.equal(init?.redirect, 'error')
      return new Response(streams[p].join(''), {
        headers: { 'content-type': 'text/event-stream; charset=utf-8' },
      })
    })
    assert.equal(r.succeeded, 1)
  }
})
test('strict benchmark alerts on total 401 auth failure while preserving stale snapshot and succeeds on partial non-auth', async () => {
  let written = ''
  const fakeWrite = async (_path: unknown, content: unknown) => {
    written = String(content)
  }
  // All 401 from empty initial snapshot -> rejects in strict mode
  await assert.rejects(
    runBenchmark(
      false,
      async () => new Response(null, { status: 401 }),
      fakeWrite as never,
      {
        strict: true,
        env: { CAPY_API_KEY: 'placeholder' },
        previous: { status: 'unmeasured', measuredAt: null, lastAttemptAt: null, stale: false, results: [] },
      },
    ),
    /authFailed=8/,
  )
  const savedUnmeasured = JSON.parse(written) as Snapshot
  assert.equal(savedUnmeasured.status, 'unmeasured')
  assert.equal(savedUnmeasured.stale, false)

  // All 401 when prior valid snapshot exists -> preserves prior snapshot with stale=true AND still rejects in strict mode
  const priorValid: Snapshot = {
    status: 'measured',
    measuredAt: '2026-12-19T00:00:00Z',
    lastAttemptAt: '2026-12-19T00:00:00Z',
    stale: false,
    results: [
      {
        model: models[0].id,
        protocol: models[0].protocols[0],
        attempted: 1,
        succeeded: 1,
        failed: 0,
        errorCode: null,
        metrics: metrics(0, { first: 10, last: 20, end: 30, chars: 2, tokens: 2 }),
      },
    ],
  }
  await assert.rejects(
    runBenchmark(
      false,
      async () => new Response(null, { status: 401 }),
      fakeWrite as never,
      { strict: true, env: { CAPY_API_KEY: 'placeholder' }, previous: priorValid },
    ),
    /authFailed=8/,
  )
  const savedStale = JSON.parse(written) as Snapshot
  assert.equal(savedStale.stale, true)
  assert.equal(savedStale.measuredAt, priorValid.measuredAt)

  // Partial success (first succeeds, rest 429) -> resolves cleanly in strict mode
  let index = 0
  const partial = await runBenchmark(
    false,
    async () => {
      const i = index++
      if (i === 0) {
        const p = models[0].protocols[0]
        return new Response(streams[p].join(''), {
          headers: { 'content-type': 'text/event-stream; charset=utf-8' },
        })
      }
      return new Response(null, { status: 429 })
    },
    fakeWrite as never,
    { strict: true, env: { CAPY_API_KEY: 'placeholder' } },
  )
  assert(!('dryRun' in partial))
  assert.equal(partial.status, 'partial')
  assert.equal(partial.succeeded, 1)
  assert.equal(partial.authFailed, 0)

  // Mixed 7 succeeded + 1 HTTP 200 embedded SSE authentication_error must fail strict gate with authFailed=1
  let mixedIdx = 0
  await assert.rejects(
    runBenchmark(
      false,
      async () => {
        const i = mixedIdx++
        if (i === 0) {
          return new Response(
            'event: error\ndata: {"type":"error","error":{"type":"authentication_error","message":"invalid"}}\n\n',
            { headers: { 'content-type': 'text/event-stream; charset=utf-8' } },
          )
        }
        const p = models[i].protocols[0]
        return new Response(streams[p].join(''), {
          headers: { 'content-type': 'text/event-stream; charset=utf-8' },
        })
      },
      fakeWrite as never,
      { strict: true, env: { CAPY_API_KEY: 'placeholder' } },
    ),
    /authFailed=1/,
  )
})
test('dry run plans enabled models with no fetch and no write', async () => {
  let calls = 0
  const forbidden = async (): Promise<never> => {
    calls++
    throw new Error('Unexpected IO')
  }
  const r = await runBenchmark(true, forbidden, forbidden)
  assert.equal(calls, 0)
  assert.equal(r.planned, models.filter((m) => m.benchmarkEnabled).length)
})
