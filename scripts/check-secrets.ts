import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { scanSecrets } from '../src/lib/secret-scanner'
async function scan(dir: string) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (dir === '.' && ['node_modules', '.git', '.cache', '.astro'].includes(entry.name)) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) await scan(path)
    else if (entry.isFile()) {
      const issues = scanSecrets(path, await readFile(path, 'utf8'))
      if (issues.length) {
        console.error(issues.join('\n'))
        process.exitCode = 1
      }
    }
  }
}
await scan('.')
