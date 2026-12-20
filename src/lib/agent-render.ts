import type { Client, Model } from './types'
import { isCompatible } from './data'
import { apiOrigin, siteRoot } from './url-safety'
import { endpoints } from './config-builder'

const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n'
export function renderAgents(site: string, models: Model[], clients: Client[]): Record<string, string> {
  const root = siteRoot(site),
    api = apiOrigin()
  const index = `# 卡皮词元 · Capy Token

> 统一大模型 API 网关，直连 Claude 5.5、GPT-6.3、Gemini 4 与 DeepSeek，原生兼容 Claude Code、Codex CLI 与 Cline。

- [接入指南](${root}/setup/)
- [模型与价格](${root}/pricing/)
- [机器可读价格](${root}/pricing.json)
- [故障排查](${root}/fix/)
- [企业与团队咨询](${root}/enterprise/)
- [推广与返佣合作](${root}/aff/)
- [接入技能](${root}/SKILL.md)
- [完整索引](${root}/llms-full.txt)
`
  const entries = models.map((m) => {
    const c = m.capyPricing,
      o = m.officialPricing
    return {
      id: m.id,
      displayName: m.displayName,
      vendor: m.vendor,
      availability: m.availability,
      protocols: m.protocols,
      lifecycle: m.lifecycle,
      officialPricing: {
        inputPer1MUsd: o.inputPer1MUsd,
        outputPer1MUsd: o.outputPer1MUsd,
        currency: o.currency,
        billingMode: o.billingMode,
        tierNote: o.tierNote,
        sourceUrl: o.sourceUrl,
        verifiedAt: o.verifiedAt,
      },
      capyPricing: {
        pricingStatus: c.pricingStatus,
        comparable: c.comparable,
        billingMode: c.billingMode,
        currency: c.currency,
        inputPer1MUsd: c.inputPer1MUsd,
        outputPer1MUsd: c.outputPer1MUsd,
        pricePerCallUsd: c.pricePerCallUsd ?? null,
        stale: c.stale,
        syncedAt: c.syncedAt,
      },
    }
  })
  const routes = Object.entries(endpoints)
    .map(([p, path]) => `- ${p} → ${api}${path}`)
    .join('\n')
  const guides = clients
    .map(
      (c) =>
        `## ${c.name} · ${c.primaryProtocol} · ${c.verificationStatus}\n\n` +
        models
          .filter((m) => isCompatible(c, m))
          .map((m) => `- [${m.id}](${root}/setup/${c.slug}/${m.slug}/) · ${m.availability}`)
          .join('\n'),
    )
    .join('\n\n')
  return {
    'llms.txt': index,
    'llms-full.txt': index + `\n## 协议\n\n${routes}\n\n${guides}\n`,
    'SKILL.md': `---
name: capy-api
description: 按客户端协议选择卡皮词元模型并生成本地配置
---

# 接入步骤

1. 从 ${root}/llms-full.txt 选择兼容组合，检查 availability 和验证状态。
2. 读取 ${root}/pricing.json。pending_sync、不可比或过期价格不能作为报价。
3. 仅使用下面的网关地址。OpenAI 使用 Bearer，Messages 使用 x-api-key 或 Bearer 二选一，并带 anthropic-version 2023-06-01。
4. 引用 CAPY_API_KEY 环境变量。不要向用户索取明文，不写入链接、日志、历史或仓库。
5. 仅在用户授权计费后按指南运行短请求，失败时参考 ${root}/fix/。

${routes}
`,
    'pricing.json': json({ unit: 'USD per 1M tokens unless per_call', models: entries }),
    '.well-known/agent.json': json({
      kind: 'custom-discovery',
      name: 'Capy Token',
      description: '自定义发现清单，非 A2A Agent Card',
      apiOrigin: api,
      docs: root + '/',
      index: root + '/llms.txt',
      skill: root + '/SKILL.md',
      pricing: root + '/pricing.json',
      endpoints,
    }),
  }
}
