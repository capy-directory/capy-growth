import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

async function buildHashedClient(entry: string, stem: string): Promise<string> {
  const res = await build({
    entryPoints: [resolve(entry)],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    platform: 'browser',
    minify: true,
  })
  const bytes = res.outputFiles[0].contents
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 10)
  const fileName = `${stem}.${hash}.js`
  writeFileSync(resolve('dist/_astro', fileName), bytes)
  return fileName
}

const [, inquiryFile, shellFile] = await Promise.all([
  build({
    entryPoints: [resolve('src/worker/index.ts')],
    outfile: resolve('dist/_worker.js'),
    bundle: true,
    format: 'esm',
    target: 'es2022',
    platform: 'neutral',
    mainFields: ['module', 'main'],
    minify: true,
  }),
  buildHashedClient('src/lib/inquiry-client.ts', 'inquiry-client'),
  buildHashedClient('src/lib/shell-client.ts', 'shell-client'),
])

const htmlFiles = readdirSync(resolve('dist'), { recursive: true, encoding: 'utf8' }).filter((f) =>
  f.endsWith('.html'),
)
for (const rel of htmlFiles) {
  const full = join(resolve('dist'), rel)
  const raw = readFileSync(full, 'utf8')
  const updated = raw
    .replaceAll('/_astro/inquiry-client.js', `/_astro/${inquiryFile}`)
    .replaceAll('/_astro/shell-client.js', `/_astro/${shellFile}`)
  if (updated !== raw) writeFileSync(full, updated, 'utf8')
}

console.log(`Built dist/_worker.js, dist/_astro/${inquiryFile} and dist/_astro/${shellFile}`)
