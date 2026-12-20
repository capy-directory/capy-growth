import { build } from 'esbuild'
import { resolve } from 'node:path'

await Promise.all([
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
  build({
    entryPoints: [resolve('src/lib/inquiry-client.ts')],
    outfile: resolve('dist/_astro/inquiry-client.js'),
    bundle: true,
    format: 'esm',
    target: 'es2022',
    platform: 'browser',
    minify: true,
  }),
  build({
    entryPoints: [resolve('src/lib/shell-client.ts')],
    outfile: resolve('dist/_astro/shell-client.js'),
    bundle: true,
    format: 'esm',
    target: 'es2022',
    platform: 'browser',
    minify: true,
  }),
])
console.log('Built dist/_worker.js, dist/_astro/inquiry-client.js and dist/_astro/shell-client.js')
