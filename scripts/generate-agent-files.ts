import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import assert from 'node:assert/strict'
import { clients, models } from '../src/lib/data'
import { renderAgents } from '../src/lib/agent-render'
import { siteOrigin } from '../src/lib/url-safety'

async function generate() {
  const result: Record<string, Buffer> = {}
  for (const [path, body] of Object.entries(renderAgents(siteOrigin(), models, clients))) {
    const file = join('public', path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, body)
    result[path] = await readFile(file)
  }
  return result
}
const first = await generate()
if (process.argv.includes('--verify')) assert.deepEqual(await generate(), first)
console.log(
  'Agent files:',
  Object.keys(first).length,
  process.argv.includes('--verify') ? 'byte-identical' : 'generated',
)
