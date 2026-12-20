import { load } from 'cheerio'

const patterns: Record<string, RegExp> = {
  anthropic: /sk-ant-[A-Za-z0-9_-]{20,}/,
  openai: /sk-[A-Za-z0-9_-]{20,}/,
  github: /gh[ps]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/,
  google: /AIza[0-9A-Za-z_-]{30,}/,
  aws: /AKIA[0-9A-Z]{16}/,
  jwt: /eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/,
}
const assignments: Record<string, RegExp> = {
  bearer: /["']?\bAuthorization\b["']?\s*[:=]\s*["']?Bearer\s+([^\s"'\x60,;<>&]+)/gi,
  cookieHeader: /["']?\bCookie\b["']?\s*:\s*["']?((?![\^~]\d+\.\d+\.\d+|\{\s*$)[^\s"'\x60,;<>&]+)/gi,
  query: /[?&](?:api_key|token|access_token)=([^\s"'\x60,;<>&#]+)/gi,
  credentialAssign:
    /(?<!\$env:)["']?\b(?:CAPY_API_KEY|CAPY_ACCESS_TOKEN|OPENAI_API_KEY|ANTHROPIC_API_KEY|ANTHROPIC_AUTH_TOKEN|CLOUDFLARE_API_TOKEN)\b["']?\s*[:=]\s*["']?(\$\{\{[^}]+\}\}|\$\{[^}]+\}|[^\s"'\x60,;<>&#}]+)["']?/g,
}
function decodeHtmlEntities(raw: string): string {
  if (!raw.includes('&')) return raw
  return load('<textarea>' + raw.replace(/</g, '\uE000') + '</textarea>')('textarea')
    .text()
    .replace(/\uE000/g, '<')
}
function decodePercentBytes(raw: string): string {
  if (!raw.includes('%')) return raw
  return raw.replace(/%([0-9a-f]{2})/gi, (m, hex: string) => {
    const code = Number.parseInt(hex, 16)
    if (code === 0x09) return '\t'
    if (code === 0x0a || code === 0x0d) return ' '
    return code >= 0x20 && code <= 0x7e ? String.fromCharCode(code) : m
  })
}
function normalizeVariants(raw: string): string[] {
  const out = new Set<string>([raw])
  let cur = raw
  for (let pass = 0; pass < 2; pass++) {
    const html = decodeHtmlEntities(cur)
    out.add(html)
    const pct = decodePercentBytes(html)
    out.add(pct)
    if (pct === cur) break
    cur = pct
  }
  return Array.from(out)
}
function placeholder(s: string) {
  return /^(?:\$(?:env:)?[\w]+|\$\{[\w.:]+\}|\$\{\{.*\}\}|YOUR_[A-Z0-9_]+|CAPY_API_KEY|CAPY_ACCESS_TOKEN|OPENAI_API_KEY|ANTHROPIC_API_KEY|ANTHROPIC_AUTH_TOKEN|CLOUDFLARE_API_TOKEN|REDACTED|placeholder|\*+|\.\.\.|""|''|true|false|null|undefined)$/i.test(
    s,
  )
}
function isSafeAssignedToken(s: string) {
  if (placeholder(s)) return true
  // Short dummy test names or JS identifiers (e.g., env destructuring `CAPY_API_KEY: key`)
  if (/^[a-z]{1,7}$/.test(s)) return true
  if (s.startsWith('env.') || s.startsWith('process.env.') || s.startsWith('secrets.')) return true
  if (/^\$\{\{/.test(s)) return true
  // PowerShell runtime prompt expression (not a hardcoded credential literal)
  if (/^\[System\.Net\.NetworkCredential\]::new\(/i.test(s)) return true
  return false
}
export function scanSecrets(path: string, body: string) {
  const issues: string[] = []
  body.split(/\r?\n/).forEach((rawLine, i) => {
    const candidates = normalizeVariants(rawLine)
    const reported = new Set<string>()
    const report = (rule: string) => {
      if (reported.has(rule)) return
      reported.add(rule)
      issues.push(`${path}:${i + 1} [${rule}]`)
    }
    for (const line of candidates) {
      for (const [id, re] of Object.entries(patterns)) if (re.test(line)) report(id)
      for (const [id, re] of Object.entries(assignments)) {
        const matches = Array.from(line.matchAll(re))
        if (
          matches.some((m) =>
            id === 'credentialAssign' ? !isSafeAssignedToken(m[1]) : !placeholder(m[1]),
          )
        )
          report(id)
      }
    }
  })
  return issues
}
