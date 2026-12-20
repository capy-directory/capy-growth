import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { clients, errors, models } from '../src/lib/data'
import { siteOrigin } from '../src/lib/url-safety'

export function renderCampaignPack(origin = siteOrigin()) {
  const xThread = `# X / Twitter 英文开发者即发帖（工具价值向）

1/ Tired of hitting 429 rate limits, card declines, or broken wire protocols when switching between Claude Code, Codex CLI, and Cline?

We built a free, zero-bloat setup configurator & troubleshooting hub for developers:
${origin}/

2/ Every snippet is protocol-accurate (no fake compatibility):
- Codex CLI → native \`/v1/responses\` + \`~/.codex/config.toml\`
- Claude Code → root \`ANTHROPIC_BASE_URL\` + clean auth separation
- Cline / Cherry Studio / Open WebUI → verified OpenAI-compatible setup

3/ Privacy-first by design:
- API keys never leave browser memory (zero storage, zero cookies, zero network calls)
- We explicitly block API keys inside \`cherrystudio://\` deep links due to client debug-log exposure
- Built-in monthly token cost simulator: ${origin}/pricing/

4/ Running a high-volume AI agent team ($500+/mo) or migrating off archived Roo Code?
Migration guide: ${origin}/fix/roo-code-archived-migration/
Team volume routing & 1:1 setup inquiry: ${origin}/enterprise/
`

  const v2exPost = `# V2EX / Linux.do 实用工具分享帖草稿（白帽、零硬广）

**建议标题**：整理了一份 2026 年末 Claude Code / Codex CLI / Cline / Open WebUI 避坑接入速查与词元成本估算器（纯静态、无外链字体）

**正文**：
最近在给团队折腾多模型 Agent 开发流（Claude Code + Codex CLI + Cline + Open WebUI），发现网上大量旧教程还停留在老模型和过时写法：
1. **Codex CLI** 现在已经走 \`/v1/responses\`，照旧教程配 Chat Completions 会直接报错；
2. **Claude Code** 同时配了 \`ANTHROPIC_AUTH_TOKEN\` 和 \`ANTHROPIC_API_KEY\` 容易凭证打架；
3. **Roo Code** 已经归档停运，团队需要平滑迁到 Cline / Claude Code；
4. **Cherry Studio** 的 \`cherrystudio://\` Deep Link 会把解码数据进日志和内部 URL 参数，直接塞真实 Key 有泄露风险。

干脆把这些踩坑点整理成了一个纯静态、国内直连秒开的免费配置生成器和报错排查站：
- 30 秒配置生成器（纯前端内存拼接，不存 localStorage、不发网络请求）：${origin}/
- 34 组协议兼容接入指南：${origin}/setup/
- 月度 Token 预算模拟器（对比 Anthropic / OpenAI / Google / DeepSeek 官方最新 2026-12 公开档位）：${origin}/pricing/
- 常见 429 / 529 / 403 / Roo Code 归档迁移排查：${origin}/fix/

同时我们也在维护 **卡皮词元（api.capy.top）** 的统一词元路由，如果团队月消耗比较高需要多模型聚合、专属分组费率或 1 对 1 接入排错，可以直接在站内留言沟通：${origin}/enterprise/

欢迎大家提 PR 或吐槽还有哪些客户端坑没覆盖到！
`

  const jikeXhs = `# 即刻 / 小红书图文文案草稿

**标题候选**：
- 别再照抄 2025 旧教程配 Claude Code 和 Codex 了！一页生成安全配置（附省钱计算器）
- Roo Code 停运了怎么办？3 分钟平滑迁移到 Cline / Claude Code / Codex 完整清单

**正文**：
做 AI 编程最烦的不是写代码，而是写到一半弹出 429 限流、529 过载，或者换个客户端配置又报错。

整理了一套给开发者免费用的「卡皮词元接入与排错工具站」：
1. 选好客户端（Cline / Claude Code / Codex CLI / Cherry Studio / Open WebUI / Cursor Grok Build）和模型，一键复制 Bash / PowerShell / config.toml / curl 验证命令
2. 内置月度 Token 成本估算器，先算清账单再跑 Agent，不花冤枉钱
3. 专门写了 8 个高频报错急救手册（429 额度/限流区分、529 过载、Roo Code 停运迁移）
4. 安全洁癖友好：密钥只留在页面内存、不做任何上报、禁用会写日志的 Deep Link

在线直达（免梯秒开）：${origin}/
高频团队/大额采购或博主返佣合作可直接点右上角「团队咨询」或私信交流。

**标签**：#ClaudeCode #Codex #Cline #AI编程 #独立开发者 #API中转 #词元服务
`

  const checklist = `# 首轮冷启动发布与获客执行清单（目标：14 天内拿下首批主动咨询与真实进账）

当前可传播的核心页面资产：
- 首页配置器：${origin}/
- 兼容接入矩阵（${clients.length} 款活跃客户端 × ${models.length} 款 2026-12 在售模型）：${origin}/setup/
- 词元成本计算器：${origin}/pricing/
- ${errors.length} 个高意图报错救急页：${origin}/fix/
- 团队大额采购与 1 对 1 咨询页（已接 Cloudflare KV 实时落库）：${origin}/enterprise/
- 开发者与博主 AFF 返佣合作页：${origin}/aff/

## 立即执行的 3 步获客动作
1. **当日发帖测试转化**：把本目录下 \`v2ex-linuxdo.md\` 与 \`jike-xiaohongshu.md\` 发到 V2EX / Linux.do / 即刻 / 小红书，并在 \`data/growth-ledger.json\` 记录发帖链接与 48 小时咨询数。
2. **当日提交搜索收录**：运行 \`npm.cmd run submit-indexnow\` 向 Bing / IndexNow 推送全站 URL；同时在 Google Search Console 提交 \`${origin}/sitemap-index.xml\`。
3. **每日盯紧真实商业指标**：只看「主动咨询工单数 → 首调激活数 → 充值进账金额」，连续 7 天 0 询盘的渠道直接止损换切入点。
`

  return {
    'x-developer-thread.md': xThread,
    'v2ex-linuxdo.md': v2exPost,
    'jike-xiaohongshu.md': jikeXhs,
    'README-launch-checklist.md': checklist,
  }
}

export async function writeCampaignPack(dir = resolve('outputs/campaigns/launch-pack-v1')) {
  const files = renderCampaignPack()
  await mkdir(dir, { recursive: true })
  for (const [name, content] of Object.entries(files)) {
    await writeFile(join(dir, name), content, 'utf8')
  }
  return { dir, files: Object.keys(files) }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  writeCampaignPack()
    .then((r) => console.log(JSON.stringify(r)))
    .catch((err) => {
      console.error(err instanceof Error ? err.message : 'Failed to generate campaign pack')
      process.exitCode = 1
    })
}
