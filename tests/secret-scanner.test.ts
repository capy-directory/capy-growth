import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scanSecrets } from '../src/lib/secret-scanner'
const x = 'a'.repeat(32)
test('runtime generated credentials, encoded forms and unprefixed assignments are redacted', () => {
  for (const sample of [
    'sk-' + x,
    'sk-ant-' + x,
    'ghp_' + x,
    'ghs_' + x,
    'github_pat_' + x,
    'AIza' + x,
    'AKIA' + 'A'.repeat(16),
    ['eyJ' + x, 'eyJ' + x, x].join('.'),
    ['Authorization', 'Bearer ' + x].join(': '),
    ['Authorization', 'Bearer%20' + x].join(': '),
    ['Cookie', 'session=' + x].join(': '),
    '?api_key' + '=' + x,
    '&token' + '=' + x,
    '&amp;token&#61;' + x,
    '&#x3f;api_key&#61;' + x,
    '&quest;api&lowbar;key&equals;' + x,
    'Authorization:&Tab;Bearer&#9;' + x,
    'Authorization: Bearer&#x9;' + x,
    'Authorization:%09Bearer%09' + x,
    '%3Fapi_key%3D' + x,
    'Authorization%3A%20Bearer%20' + x,
    'CAPY_API_KEY=' + 'live_' + x.slice(0, 16),
    'CAPY_ACCESS_TOKEN: "' + 'tok_' + x.slice(0, 16) + '"',
    '{"CAPY_API_KEY": "' + 'live_' + x.slice(0, 16) + '"}',
  ]) {
    const hits = scanSecrets('tests/a.ts', 'line\n' + sample)
    assert(hits.length, 'Expected detection for synthetic sample')
    hits.forEach((line) => {
      assert.match(line, /^tests\/a\.ts:2 \[\w+\]$/)
      assert(!line.includes(x.slice(0, 12)))
    })
  }
})
test('environment references, placeholders and package names are safe', () => {
  for (const sample of [
    'Authorization: Bearer $CAPY_API_KEY',
    'Authorization: Bearer $env:CAPY_API_KEY',
    'Authorization: Bearer YOUR_CAPY_API_KEY',
    'Cookie: $COOKIE',
    '?token=' + 'YOUR_TOKEN',
    'CAPY_API_KEY=$CAPY_API_KEY',
    'CAPY_API_KEY: ${{ secrets.CAPY_API_KEY }}',
    'CAPY_ACCESS_TOKEN: token',
    '$env:CAPY_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "CAPY_API_KEY" -AsSecureString)).Password',
    '"cookie": "^1.1.1"',
    'sk-' + 'a'.repeat(19),
  ])
    assert.deepEqual(scanSecrets('src/file', sample), [])
})
