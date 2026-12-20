#!/usr/bin/env node
// Zero-dependency streaming TTFT / TPS benchmark CLI for any OpenAI or Anthropic compatible API.
// Credentials are read strictly from environment variables (CAPY_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY).

import { performance } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

export function parseArgs(argv) {
  const opts = {
    baseUrl: process.env.CAPY_BENCH_BASE_URL || 'https://api.capy.top',
    protocol: 'openai-chat',
    model: 'gpt-6-luna',
    samples: 1,
    timeoutMs: 30000,
    dryRun: false,
    help: false,
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') opts.help = true
    else if (arg === '--dry-run') opts.dryRun = true
    else if (arg === '--base-url' && argv[i + 1]) opts.baseUrl = argv[++i]
    else if (arg === '--protocol' && argv[i + 1]) opts.protocol = argv[++i]
    else if (arg === '--model' && argv[i + 1]) opts.model = argv[++i]
    else if (arg === '--samples' && argv[i + 1]) opts.samples = Number(argv[++i])
    else if (arg === '--timeout' && argv[i + 1]) opts.timeoutMs = Number(argv[++i])
  }
  if (!['openai-chat', 'openai-responses', 'anthropic-messages'].includes(opts.protocol)) {
    throw new Error('Unsupported --protocol (use openai-chat, openai-responses, or anthropic-messages)')
  }
  if (!Number.isInteger(opts.samples) || opts.samples < 1 || opts.samples > 10) {
    throw new Error('--samples must be an integer between 1 and 10')
  }
  const parsed = new URL(opts.baseUrl)
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error('--base-url must use https:// (or localhost for local testing)')
  }
  opts.baseUrl = parsed.origin + parsed.pathname.replace(/\/+$/, '')
  return opts
}

export function buildProbeSpec(opts) {
  const root = opts.baseUrl.replace(/\/v1$/, '')
  if (opts.protocol === 'anthropic-messages') {
    return {
      url: `${root}/v1/messages`,
      body: {
        model: opts.model,
        stream: true,
        max_tokens: 48,
        messages: [{ role: 'user', content: 'Reply with OK and 2 short words.' }],
      },
    }
  }
  if (opts.protocol === 'openai-responses') {
    return {
      url: `${root}/v1/responses`,
      body: {
        model: opts.model,
        stream: true,
        max_output_tokens: 48,
        input: 'Reply with OK and 2 short words.',
      },
    }
  }
  return {
    url: `${root}/v1/chat/completions`,
    body: {
      model: opts.model,
      stream: true,
      stream_options: { include_usage: true },
      max_tokens: 48,
      messages: [{ role: 'user', content: 'Reply with OK and 2 short words.' }],
    },
  }
}

export async function runOnce(opts, apiKey, send = fetch) {
  const spec = buildProbeSpec(opts)
  const headers = { 'content-type': 'application/json' }
  if (opts.protocol === 'anthropic-messages') {
    headers['anthropic-version'] = '2023-06-01'
    headers['x-api-key'] = apiKey
  } else {
    headers['authorization'] = `Bearer ${apiKey}`
  }
  const start = performance.now()
  const res = await send(spec.url, {
    method: 'POST',
    headers,
    body: JSON.stringify(spec.body),
    redirect: 'error',
    signal: AbortSignal.timeout(opts.timeoutMs),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  if (!res.body) throw new Error('Empty stream body')

  const decoder = new TextDecoder('utf-8', { fatal: true })
  const reader = res.body.getReader()
  let buf = ''
  let first = null
  let last = null
  let end = null
  let chars = 0
  let outputTokens = null

  const consumeFrame = (frame, now) => {
    const dataLines = frame
      .split(/\r?\n/)
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).replace(/^ /, ''))
    const data = dataLines.join('\n').trim()
    if (!data) return
    if (opts.protocol === 'openai-chat' && data === '[DONE]') {
      end = now
      return
    }
    const obj = JSON.parse(data)
    if (opts.protocol === 'openai-chat') {
      const txt = obj?.choices?.[0]?.delta?.content
      if (typeof txt === 'string' && txt.length) {
        first ??= now
        last = now
        chars += Array.from(txt).length
      }
      if (typeof obj?.usage?.completion_tokens === 'number' && obj.usage.completion_tokens > 0) {
        outputTokens = obj.usage.completion_tokens
      }
    } else if (opts.protocol === 'openai-responses') {
      if (obj?.type === 'response.output_text.delta' && typeof obj.delta === 'string' && obj.delta.length) {
        first ??= now
        last = now
        chars += Array.from(obj.delta).length
      }
      if (obj?.type === 'response.completed') {
        if (typeof obj?.response?.usage?.output_tokens === 'number' && obj.response.usage.output_tokens > 0) {
          outputTokens = obj.response.usage.output_tokens
        }
        end = now
      }
    } else if (opts.protocol === 'anthropic-messages') {
      if (obj?.type === 'content_block_delta' && obj?.delta?.type === 'text_delta' && obj?.delta?.text) {
        first ??= now
        last = now
        chars += Array.from(obj.delta.text).length
      }
      if (obj?.type === 'message_delta' && typeof obj?.usage?.output_tokens === 'number' && obj.usage.output_tokens > 0) {
        outputTokens = obj.usage.output_tokens
      }
      if (obj?.type === 'message_stop') end = now
    }
  }

  try {
    while (end === null) {
      const { value, done } = await reader.read()
      if (done) break
      buf += decoder.decode(value, { stream: true })
      const frames = buf.split(/\r?\n\r?\n/)
      buf = frames.pop() ?? ''
      for (const f of frames) {
        consumeFrame(f, performance.now())
        if (end !== null) break
      }
    }
  } finally {
    void reader.cancel().catch(() => {})
  }

  if (end === null || first === null || last === null) throw new Error('Incomplete stream')
  const totalMs = end - start
  const ttftMs = first - start
  const genDurationMs = last - first
  return {
    ttftMs: Number(ttftMs.toFixed(1)),
    totalMs: Number(totalMs.toFixed(1)),
    outputTokens,
    e2eTps: outputTokens && totalMs > 0 ? Number((outputTokens / (totalMs / 1000)).toFixed(2)) : null,
    genTps:
      outputTokens && outputTokens > 1 && genDurationMs > 0
        ? Number(((outputTokens - 1) / (genDurationMs / 1000)).toFixed(2))
        : null,
    charsPerSec: totalMs > 0 ? Number((chars / (totalMs / 1000)).toFixed(2)) : null,
  }
}

export async function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv)
  if (opts.help) {
    console.log(
      [
        'capy-bench — Streaming TTFT & TPS benchmark CLI for OpenAI / Anthropic compatible endpoints',
        '',
        'Usage:',
        '  CAPY_API_KEY=... npx capy-bench --base-url https://api.capy.top --protocol openai-chat --model gpt-6-luna --samples 3',
        '',
        'Options:',
        '  --base-url <url>     API origin (default: https://api.capy.top)',
        '  --protocol <name>    openai-chat | openai-responses | anthropic-messages',
        '  --model <id>         Model ID to probe',
        '  --samples <1-10>     Number of streaming probes (default: 1)',
        '  --timeout <ms>       Request timeout in ms (default: 30000)',
        '  --dry-run            Validate endpoint and request body with zero network I/O',
        '',
        'Docs & 30s client setup guides: https://docs.capy.top/setup/',
      ].join('\n'),
    )
    return
  }
  const spec = buildProbeSpec(opts)
  if (opts.dryRun) {
    console.log(JSON.stringify({ dryRun: true, url: spec.url, protocol: opts.protocol, model: opts.model, samples: opts.samples }, null, 2))
    return
  }
  const apiKey =
    process.env.CAPY_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY || ''
  if (!apiKey) {
    console.error('Missing API key in env (set CAPY_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY).')
    process.exitCode = 1
    return
  }
  const results = []
  for (let i = 0; i < opts.samples; i++) {
    results.push(await runOnce(opts, apiKey))
  }
  console.log(JSON.stringify({ endpoint: spec.url, protocol: opts.protocol, model: opts.model, results }, null, 2))
  console.log('\nNeed multi-model setup guides or team volume pricing? https://docs.capy.top/setup/')
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : 'Benchmark error')
    process.exitCode = 1
  })
}
