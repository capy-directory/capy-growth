import type { ApiProtocol, ErrorCode } from './types'

const AUTH_ERROR_TYPES = new Set([
  'authentication_error',
  'permission_error',
  'invalid_api_key',
  'unauthorized',
  'forbidden',
  'auth_error',
])

function isAuthErrorPayload(obj: Record<string, unknown>): boolean {
  const candidates: unknown[] = [obj, obj.error, (obj.response as Record<string, unknown> | undefined)?.error]
  for (const item of candidates) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const rec = item as Record<string, unknown>
    for (const field of [rec.type, rec.code]) {
      if (typeof field === 'string') {
        const norm = field.trim().toLowerCase()
        if (AUTH_ERROR_TYPES.has(norm) || norm === '401' || norm === '403') return true
      }
      if (field === 401 || field === 403) return true
    }
    for (const statusField of [rec.status, rec.status_code]) {
      if (statusField === 401 || statusField === 403 || statusField === '401' || statusField === '403')
        return true
    }
  }
  return false
}

export class ProbeFailure extends Error {
  constructor(readonly code: ErrorCode) {
    super(code)
  }
}
export class StreamParser {
  private decoder = new TextDecoder('utf-8', { fatal: true })
  private buffer = ''
  first: number | null = null
  last: number | null = null
  end: number | null = null
  chars = 0
  tokens: number | null = null
  constructor(private protocol: ApiProtocol) {}

  push(chunk: Uint8Array, now: number) {
    if (this.end !== null) return
    try {
      this.buffer += this.decoder.decode(chunk, { stream: true })
    } catch {
      throw new ProbeFailure('INVALID_RESPONSE')
    }
    const frames = this.buffer.split(/\r?\n\r?\n/)
    this.buffer = frames.pop()!
    if (this.buffer.length > 1_048_576) throw new ProbeFailure('INVALID_RESPONSE')
    for (const frame of frames) {
      this.parse(frame, now)
      if (this.end !== null) break
    }
  }
  private text(s: unknown, now: number) {
    if (typeof s !== 'string' || !s.length) return
    this.first ??= now
    this.last = now
    this.chars += Array.from(s).length
  }
  private usage(value: unknown) {
    if (value === undefined) return
    if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 1) this.tokens = value
    else this.tokens = null
  }
  private parse(frame: string, now: number) {
    let event = ''
    const parts: string[] = []
    for (const line of frame.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim()
      if (line.startsWith('data:')) parts.push(line.slice(5).replace(/^ /, ''))
    }
    const failed = (t: unknown) =>
      t === 'error' || t === 'response.failed' || t === 'response.incomplete'
    const data = parts.join('\n').trim()
    if (!data) {
      if (failed(event)) throw new ProbeFailure('STREAM_ERROR')
      return
    }
    if (this.protocol === 'openai-chat' && data === '[DONE]') {
      this.end = now
      return
    }
    let obj
    try {
      obj = JSON.parse(data)
    } catch {
      if (failed(event)) throw new ProbeFailure('STREAM_ERROR')
      throw new ProbeFailure('INVALID_RESPONSE')
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      if (failed(event)) throw new ProbeFailure('STREAM_ERROR')
      throw new ProbeFailure('INVALID_RESPONSE')
    }
    if (
      isAuthErrorPayload(obj) ||
      failed(event) ||
      obj.error ||
      obj.response?.error ||
      failed(obj.type) ||
      ['failed', 'incomplete'].includes(obj.response?.status)
    ) {
      throw new ProbeFailure(isAuthErrorPayload(obj) ? 'AUTH_FAILED' : 'STREAM_ERROR')
    }
    const kind = obj.type ?? event
    switch (this.protocol) {
      case 'openai-chat':
        if (Array.isArray(obj.choices))
          for (const choice of obj.choices) this.text(choice?.delta?.content, now)
        if ('usage' in obj) this.usage(obj.usage?.completion_tokens ?? null)
        break
      case 'openai-responses':
        if (kind === 'response.output_text.delta') this.text(obj.delta, now)
        if (kind === 'response.completed') {
          this.usage(obj.response?.usage?.output_tokens ?? null)
          this.end = now
        }
        break
      case 'anthropic-messages':
        if (kind === 'content_block_delta' && obj.delta?.type === 'text_delta')
          this.text(obj.delta.text, now)
        if (kind === 'message_delta' && 'usage' in obj) this.usage(obj.usage?.output_tokens ?? null)
        if (kind === 'message_stop') {
          if ('usage' in obj) this.usage(obj.usage?.output_tokens ?? null)
          this.end = now
        }
        break
      default:
        throw new ProbeFailure('UNSUPPORTED_PROTOCOL')
    }
  }
  finish() {
    if (this.end === null) throw new ProbeFailure('TRUNCATED_STREAM')
    if (this.first === null || this.last === null) throw new ProbeFailure('INVALID_RESPONSE')
    return { first: this.first, last: this.last, end: this.end, chars: this.chars, tokens: this.tokens }
  }
}
