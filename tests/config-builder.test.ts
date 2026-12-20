import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse } from 'smol-toml'
import { readFileSync } from 'node:fs'
import { clients, models, getCompatibleSetupPairs } from '../src/lib/data'
import {
  validKey,
  buildConfig,
  headers,
  requestBody,
  endpoints,
  bashQuote,
  psQuote,
  tomlQuote,
} from '../src/lib/config-builder'

test('reject shell metacharacters, controls, whitespace, overlength and model injection', () => {
  assert(validKey('A'.repeat(256)))
  for (const s of [
    '',
    'A'.repeat(257),
    '\n',
    'a\r',
    'x\t',
    '汉字',
    'a b',
    'a\0',
    ';ls',
    '$(id)',
    'a&b',
    'a|b',
    '<x>',
    '"',
    "'",
    '\x60',
    'a\\b',
    '%PATH%',
  ]) {
    assert(!validKey(s))
    if (s) assert.throws(() => buildConfig(clients[0], models[0], s))
  }
  assert.throws(() => buildConfig(clients[0], { ...models[0], requestedModel: 'x\nid' }))
  assert.throws(() => buildConfig(clients[1], models.at(-1)!))
  assert.equal(psQuote("a'b"), "'a''b'")
  assert.equal(bashQuote("a'b"), "'a'\\''b'")
  const dirty = 'a"\n\\\x7f'
  assert.equal(parse('x = ' + tomlQuote(dirty)).x, dirty)
})
test('all CLI examples reference the environment and match the actual wire protocol', () => {
  const key = 'synthetic-' + String(123)
  for (const { client: c, model: m } of getCompatibleSetupPairs()) {
    const { key: field, ...config } = buildConfig(c, m, key)
    assert.equal(field, key)
    assert(!JSON.stringify(config).includes(key))
    assert(!JSON.stringify(config).includes('cherrystudio://'))
    const p = c.primaryProtocol
    for (const cmd of [config.curl, config.curlPS]) {
      assert(cmd.includes('https://api.capy.top' + endpoints[p]))
      assert(cmd.includes(JSON.stringify(requestBody(m, p))))
      assert(!cmd.includes('--location'))
    }
    assert(config.curl.includes('$CAPY_API_KEY'))
    assert(config.curlPS.includes('$env:CAPY_API_KEY'))
    if (c.slug === 'codex-cli') {
      const toml = parse(config.file)
      assert.equal(toml.model_provider, 'capy')
      assert.equal(toml.model, m.id)
      assert.deepEqual(JSON.parse(JSON.stringify(toml.model_providers)), {
        capy: {
          name: 'CapyAPI',
          base_url: 'https://api.capy.top/v1',
          env_key: 'CAPY_API_KEY',
          wire_api: 'responses',
        },
      })
      assert(!config.curl.includes('chat/completions'))
    } else if (c.slug === 'open-webui') {
      assert(config.file.includes('OPENAI_API_BASE_URLS') && config.file.includes('OPENAI_API_KEYS'))
      assert(c.location.includes('Admin Panel'))
    } else assert.doesNotThrow(() => JSON.parse(config.file))
  }
})
test('Claude Code selects one auth header and root URL', () => {
  for (const auth of ['bearer', 'x-api-key'] as const) {
    const cfg = buildConfig(clients[1], models[0], '', auth)
    assert.equal(cfg.base, 'https://api.capy.top')
    const h = headers('anthropic-messages', 'placeholder', auth)
    assert.equal('Authorization' in h, auth === 'bearer')
    assert.equal('x-api-key' in h, auth === 'x-api-key')
    assert.equal(h['anthropic-version'], '2023-06-01')
    assert.equal('ANTHROPIC_AUTH_TOKEN' in JSON.parse(cfg.file).env, auth === 'bearer')
  }
})
test('no HTML sinks, form submission, network, persistent storage or custom destination', () => {
  const src = readFileSync('src/components/QuickstartBuilder.astro', 'utf8')
  assert.doesNotMatch(
    src,
    /innerHTML|outerHTML|fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|\.cookie|console\.|<form|apiBaseUrl|location\.href|history\./i,
  )
  assert(src.includes('type="password"') && src.includes('autocomplete="off"'))
})
