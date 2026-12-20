import { apiOrigin } from './url-safety'
import type { ApiProtocol, Auth, Client, Model } from './types'

export const endpoints = {
  'openai-chat': '/v1/chat/completions',
  'openai-responses': '/v1/responses',
  'anthropic-messages': '/v1/messages',
} as const
export const placeholder = 'YOUR_CAPY_API_KEY'
export function validKey(key: string) {
  return /^[A-Za-z0-9_.-]{1,256}$/.test(key)
}
export function bashQuote(s: string) {
  return "'" + s.replaceAll("'", "'\\''") + "'"
}
export function psQuote(s: string) {
  return "'" + s.replaceAll("'", "''") + "'"
}
export function tomlQuote(s: string) {
  return JSON.stringify(s).replaceAll('\x7f', '\\u007f')
}

export function requestBody(m: Model, p: ApiProtocol) {
  const limit = m.requestParamProfile[p]
  if (!m.protocols.includes(p) || !limit || !/^[\w.-]+$/.test(m.requestedModel))
    throw new Error('Unsupported model')
  const prompt = 'Reply with only the word OK.'
  return {
    model: m.requestedModel,
    stream: true,
    [limit]: 256,
    ...(p === 'openai-responses'
      ? { input: prompt }
      : { messages: [{ role: 'user', content: prompt }] }),
    ...(p === 'openai-chat' && { stream_options: { include_usage: true } }),
  }
}
export function headers(p: ApiProtocol, key: string, auth: Auth) {
  const result: Record<string, string> = { 'Content-Type': 'application/json' }
  if (p === 'anthropic-messages') result['anthropic-version'] = '2023-06-01'
  if (p === 'anthropic-messages' && auth === 'x-api-key') result['x-api-key'] = key
  else result.Authorization = 'Bearer ' + key
  return result
}
export function buildConfig(client: Client, model: Model, key = '', auth: Auth = 'x-api-key') {
  if (key && !validKey(key)) throw new Error('Invalid credential format')
  const p = client.primaryProtocol
  const body = JSON.stringify(requestBody(model, p))
  const url = apiOrigin() + endpoints[p]
  const messages = p === 'anthropic-messages'
  const base = apiOrigin() + (messages ? '' : '/v1')
  const id = model.requestedModel
  const env: Record<string, string> = {}
  const fields: Record<string, string> = { 'Base URL': base, 'Model ID': id }
  let file = ''
  let bash = 'read -rs -p "CAPY_API_KEY: " CAPY_API_KEY; echo; export CAPY_API_KEY'
  let powershell =
    '$env:CAPY_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "CAPY_API_KEY" -AsSecureString)).Password'
  if (client.slug === 'codex-cli') {
    file = `model = ${tomlQuote(id)}
model_provider = "capy"

[model_providers.capy]
name = "CapyAPI"
base_url = ${tomlQuote(base)}
env_key = "CAPY_API_KEY"
wire_api = "responses"`
  } else if (messages) {
    bash += '\nunset ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY'
    powershell +=
      '\nRemove-Item Env:ANTHROPIC_AUTH_TOKEN, Env:ANTHROPIC_API_KEY -ErrorAction SilentlyContinue'
    env.ANTHROPIC_BASE_URL = base
    env.ANTHROPIC_MODEL = id
    env[auth === 'bearer' ? 'ANTHROPIC_AUTH_TOKEN' : 'ANTHROPIC_API_KEY'] = placeholder
  } else if (client.slug === 'open-webui') {
    env.OPENAI_API_BASE_URL = base
    env.OPENAI_API_KEY = placeholder
    file = `# 单连接
OPENAI_API_BASE_URL=${base}
OPENAI_API_KEY=${placeholder}

# 多连接替代方案，按索引配对
# OPENAI_API_BASE_URLS=${base};${base}
# OPENAI_API_KEYS=FIRST_KEY;SECOND_KEY`
  } else {
    fields.Provider = client.slug === 'cursor' ? 'OpenAI' : 'OpenAI Compatible'
    if (client.slug === 'cursor') fields['Override OpenAI Base URL'] = base
  }
  for (const [name, value] of Object.entries(env)) {
    bash += `\nexport ${name}=${value === placeholder ? '"$CAPY_API_KEY"' : bashQuote(value)}`
    powershell += `\n$env:${name} = ${value === placeholder ? '$env:CAPY_API_KEY' : psQuote(value)}`
  }
  if (!file) file = JSON.stringify(messages ? { env } : { ...fields, 'API Key': placeholder }, null, 2)
  function flags(ref: string) {
    return Object.entries(headers(p, ref, auth))
      .map(([k, v]) => `-H "${k}: ${v}"`)
      .join(' ')
  }
  // Pipe ASCII JSON through stdin to avoid Windows PowerShell 5.1 native quote stripping.
  const curl = `curl -q -N --max-redirs 0 --fail-with-body ${url} ${flags('$CAPY_API_KEY')} --data-binary ${bashQuote(body)}`
  const curlPS = `${psQuote(body)} | curl.exe -q -N --max-redirs 0 --fail-with-body ${url} ${flags('$env:CAPY_API_KEY')} --data-binary '@-'`
  return { base, id, key: key || placeholder, bash, powershell, file, curl, curlPS }
}

const sampleEvents: Record<ApiProtocol, string> = {
  'openai-chat': 'data: {"choices":[{"delta":{"content":"OK"}}]}\n\n' + 'data: [DONE]\n\n',
  'openai-responses':
    'event: response.output_text.delta\ndata: {"type":"response.output_text.delta","delta":"OK"}\n\n' +
    'event: response.completed\ndata: {"type":"response.completed","response":{"status":"completed"}}\n\n',
  'anthropic-messages':
    'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"OK"}}\n\n' +
    'event: message_stop\ndata: {"type":"message_stop"}\n\n',
}

// A protocol excerpt, independent of the local clipboard credential.
export function wirePreview(client: Client, model: Model, auth: Auth = 'x-api-key') {
  const p = client.primaryProtocol
  const lines = Object.entries(headers(p, placeholder, auth)).map(([name, value]) => name + ': ' + value)
  return [
    'POST ' + endpoints[p],
    ...lines,
    '',
    JSON.stringify(requestBody(model, p)),
    '',
    'SSE · text/event-stream',
    sampleEvents[p],
  ].join('\n')
}
