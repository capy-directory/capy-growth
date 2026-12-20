# 卡皮词元（CapyAPI）P0 自动化获客增长引擎架构与实现规格

> 版本：**v2.0-final**（已全量整合 Stage 2 Astra High 只读审稿的 8 项 P0、12 项 P1 及 Muse 隔离专项意见，定稿进入 Stage 3 实现）
> 仓库路径：`D:\开发项目\capy-growth`
> 需求基线：`BRIEF.md`

---

## 1. 目标与不可越界红线

构建独立部署、单源驱动、100% 白帽合规的 **卡皮词元（`api.capy.top`）P0 获客增长与文档站 + 自动化管线**，由 `data/*.json` 单一数据源同步驱动：
1. **程序化 SEO（pSEO）矩阵**：客户端 × 模型协议兼容接入页 + 合规报错救急与迁移页 + 透明定价与词元成本模拟计算器 + 透明实测看板。
2. **Agent-Native 发现协议包**：`llms.txt`、`llms-full.txt`、`SKILL.md`、`pricing.json`、`/.well-known/agent.json`（显式标注为自定义发现清单，不冒称 A2A `agent-card.json`）。
3. **30 秒首调安全配置器**：纯前端内存拼接，强制环境变量引用优先，绝不外送、持久化或向 Deep Link 注入真实密钥。
4. **真实定价同步 & 三协议流式测速脚本 + CI/CD 闭环工作流**。
5. **交 Muse 的 `capy.top` 最小协同导流规格**（`specs/muse-capy-top-integration.md`，只产文档，绝不修改主站或部署管线）。

### 核心安全与合规红线（CI 强门禁）
1. **主站彻底隔离**：严禁触碰 `capy.top` 主站源码、KV、DNS、`deploy_site.py` 或主站生产项目。本仓库仅面向独立子域（默认 `SITE_URL=https://docs.capy.top`）。
2. **数据绝对诚实（零造假、零旧模型误导）**：
   - 严禁伪造任何 TTFT/TPS 实测数据或虚假折扣价。未运行真实探针前，`data/benchmarks.latest.json` 必须为 `status: "unmeasured"` 且 `results: []`；未通过授权定价接口同步前，`capyPricing.pricingStatus` 必须为 `"pending_sync"` 且可比价格字段为 `null`。
   - 所有模型严格选用 2026-12 在售活跃模型，并标注 `lifecycle`、`verifiedAt`、`availability`（线上网关实测前标注 `"pending_gateway_verification"`，禁止把 `/v1/models` 列出等同于实调通过）。
   - 所有客户端页面标注 `verificationStatus: "docs_verified" | "live_verified"`，客户端实际首调成功前不得宣称已完成现网首调验证。
3. **密钥零泄露 & 禁用含密钥 Deep Link**：
   - P0 **严禁**将真实 API Key 放入 `cherrystudio://` 或任何其他 Deep Link URL（因 Cherry Studio 协议处理器会写入调试日志并拼入内部设置页查询串，Base64 不具备保密性）。默认提供分字段安全复制与手动导入步骤，并公开说明安全原因。
   - 严禁向用户开放任意 `apiBaseUrl` 覆盖输入框（防止将用户 Key 诱导发往恶意第三方域名）；所有生成示例固定使用受控公网 HTTPS Origin（`https://api.capy.top`），校验拒绝用户信息、非标准端口、查询串、片段与重定向。
   - 严禁任何源码、数据、测试文件、日志或 Git 历史包含真实密钥；严禁暴露回源内部域名（仅用 `https://api.capy.top`）。
4. **防注入与防 XSS**：
   - 配置器对输入 Key 做严格字符集校验（仅允许可见 ASCII 非空白/非控制字符，限制长度 `<= 256`，拒绝换行/控制字符/Shell 元字符），并对 Bash、PowerShell、JSON、TOML 分别实现严格转义。
   - 生成的 CLI/curl 命令**优先引用环境变量**（`$CAPY_API_KEY` / `$env:CAPY_API_KEY`），避免真实 Key 进入终端历史；输入框默认 `type="password"`、`autocomplete="off"`，禁止自动复制、表单提交、Storage 写入、URL 变更、网络请求或 `console` 输出。
   - 前端动态文本一律使用 `textContent`（禁用 `innerHTML`）；JSON-LD 序列化必须使用 `safeJsonLd()` 转义 `<` (`\u003c`)、`>` (`\u003e`)、`&` (`\u0026`)、`\u2028`、`\u2029`，杜绝 `</script>` 闭合注入。
5. **合规文案与国内直连友好**：
   - 报错救急页（地区受限、封号、绑卡失败等）优先说明官方排查与申诉路径，**严禁**出现「绕过地区限制」「保证解封」「永不封号」等违规承诺；定位为「面向合规开发者的统一多模型词元 API 聚合与容灾切换参考」。
   - 严禁引入 `fonts.googleapis.com`、`fonts.gstatic.com` 或海外阻塞 CDN，全部使用系统字体栈与本地内联 SVG。

---

## 2. 技术选型与构建契约

- **运行环境**：Node.js `>= 22.0.0`（当前 `v22.20.0`），Windows PowerShell 5.1 统一使用 `npm.cmd`、`npx.cmd`、`curl.exe`；源码与脚本使用 UTF-8 (无 BOM) + LF，路径操作统一使用 `node:path` / `pathToFileURL`（完整兼容中文目录如 `D:\开发项目\capy-growth` 与空格目录）。
- **单根包结构**：仓库根目录单 `package.json`，构建输出固定为 `dist/`（彻底消除 `site/dist` 嵌套路径），提交 `package-lock.json`，CI 统一使用 `npm ci`。
- **框架与样式**：
  - **Astro 5**（`output: 'static'`、`build: { format: 'directory' }`、`trailingSlash: 'always'`）+ **`@astrojs/sitemap`** + **Tailwind CSS v4（`@tailwindcss/vite`）**。
  - `src/layouts/BaseLayout.astro` 显式导入 `../styles/global.css`；动态状态样式使用静态完整类名映射（禁止动态拼接 Tailwind 类名片段）。
  - 提供根级 `src/pages/404.astro`（构建输出 `dist/404.html`），防止 Cloudflare Pages 将未知路径误当 SPA 返回首页。
  - 提供 `src/pages/robots.txt.ts` 静态端点（构建输出 `dist/robots.txt`，**不带尾斜杠**），按构建期 `SITE_URL` 生成规范 `Sitemap:` 指向。
- **环境变量读取**：`SITE_URL` 在 `astro.config.mjs` 与 `scripts/` 中通过统一 helper（`process.env.SITE_URL || site.defaultSiteUrl`）显式校验解析后的 `URL`（要求 `https:` 协议且无尾部冗余路径），不依赖 Astro 自动加载 `.env`。
- **类型与测试**：
  - `npm run typecheck` 同时执行 `tsc --noEmit` 与 `astro check`（覆盖 `.astro` 模板类型检查）。
  - 源码单测使用 `tsx --test` + `node:test` + `node:assert/strict`；执行顺序严格遵循 **数据校验 → 源码单测 → Agent 文件生成 → 类型检查 → Astro 构建 → dist 产物验收 → 全仓密钥扫描**，保证干净 checkout 零前置依赖。

---

## 3. 仓库目录结构

```text
capy-growth/
├── astro.config.mjs
├── package.json
├── package-lock.json
├── tsconfig.json
├── .editorconfig
├── .gitignore                        # 忽略 node_modules, dist, .astro, .env, .env.*, !/.env.example
├── .env.example
├── BRIEF.md
├── docs/
│   └── P0-GROWTH-ENGINE-SPEC.md
├── specs/
│   └── muse-capy-top-integration.md  # 飞轮4：Muse 主站最小导流规格（含严苛隔离/CSP/中性文案条款）
├── data/
│   ├── site.json
│   ├── models.json
│   ├── clients.json
│   ├── errors.json
│   └── benchmarks.latest.json
├── src/
│   ├── styles/global.css
│   ├── lib/
│   │   ├── types.ts                  # 全仓强类型定义（3协议、计费模式、状态机、错误枚举）
│   │   ├── data.ts                   # data/*.json 读取 + 兼容矩阵动态推导
│   │   ├── url-safety.ts             # Origin 校验、canonical 解析比较、JSON-LD 安全转义
│   │   ├── config-builder.ts         # 纯函数：6大活跃客户端配置生成、严格转义与环境变量优先策略
│   │   ├── cost-calculator.ts        # 纯函数：词元成本模拟（支持已知价对比 & 自定义倍率模拟、边界防御）
│   │   ├── sse-parser.ts             # 纯函数：3协议流式 SSE 状态机（UTF-8拆包/CRLF/多行data/usage/断流）
│   │   ├── benchmark-core.ts         # 纯函数：TTFT/TPS聚合、状态机判定、白名单错误码映射
│   │   ├── pricing-sync-core.ts      # 纯函数：New API 定价映射、不可比计费标记、故障保护
│   │   ├── secret-scanner.ts         # 纯函数：密钥/JWT/Cookie/Token 静态规则引擎（仅报路径/行号/规则名）
│   │   ├── seo.ts                    # Canonical、JSON-LD 构造（仅描述页面可见事实）
│   │   └── agent-render.ts           # 纯函数：确定性渲染 5 个 Agent 发现文件（仅使用已验证公开白名单字段）
│   ├── layouts/BaseLayout.astro
│   ├── components/
│   │   ├── QuickstartBuilder.astro   # 30秒安全配置器（password输入、零持久化、零网络请求、textContent渲染）
│   │   ├── CostCalculator.astro      # 词元省钱模拟器
│   │   ├── CodeBlock.astro
│   │   └── StatusBadge.astro
│   └── pages/
│       ├── index.astro
│       ├── 404.astro                 # 输出 dist/404.html
│       ├── robots.txt.ts             # 输出 dist/robots.txt
│       ├── pricing.astro
│       ├── status.astro
│       ├── setup/
│       │   ├── index.astro
│       │   └── [client]/[model].astro
│       └── fix/
│           ├── index.astro
│           └── [slug].astro
├── public/
│   ├── favicon.svg
│   ├── llms.txt                      # 由 generate-agent-files.ts 自动生成
│   ├── llms-full.txt
│   ├── SKILL.md
│   ├── pricing.json
│   └── .well-known/agent.json
├── scripts/
│   ├── validate-data.ts
│   ├── generate-agent-files.ts
│   ├── sync-pricing.ts
│   ├── run-benchmark.ts
│   ├── check-secrets.ts
│   └── verify-dist.ts
├── tests/
│   ├── data-and-agent.test.ts
│   ├── config-builder.test.ts
│   ├── cost-calculator.test.ts
│   ├── sse-and-benchmark.test.ts
│   ├── pricing-sync.test.ts
│   ├── secret-scanner.test.ts
│   └── dist-smoke.test.ts
└── .github/workflows/
    ├── ci-deploy.yml                 # PR只读零Secret验证 + main受控部署（支持 reusable workflow_call）
    └── hourly-metrics.yml            # 非整点定时+手动触发，共用并发锁，语意变更才提交并直接串联部署
```

---

## 4. 数据契约修订（整合 P0-01 / P0-02 / P0-05 / P0-07）

### 4.1 协议枚举（三协议拆分）
`type ApiProtocol = "openai-chat" | "openai-responses" | "anthropic-messages";`

| 协议 | 规范端点 | 认证头 | 首个有效文本信号 | 正常结束与用量字段 |
| :--- | :--- | :--- | :--- | :--- |
| `openai-chat` | `https://api.capy.top/v1/chat/completions` | `Authorization: Bearer $CAPY_API_KEY` | `choices[].delta.content`（非空字符串） | `[DONE]`；请求 `stream_options: { include_usage: true }` 读最终 `usage.completion_tokens` |
| `openai-responses` | `https://api.capy.top/v1/responses` | `Authorization: Bearer $CAPY_API_KEY` | `event: response.output_text.delta` / `type === "response.output_text.delta"` 的非空 `delta` | `response.completed`，读最终 `response.usage.output_tokens` |
| `anthropic-messages` | `https://api.capy.top/v1/messages`（SDK Base URL 为根地址 `https://api.capy.top`） | `x-api-key` 或 `Authorization: Bearer`（二选一，按网关验证结果切换）+ `anthropic-version: 2023-06-01` | `content_block_delta` 中 `delta.type === "text_delta"` 非空 `delta.text` | `message_stop`，读累计 `message_delta.usage.output_tokens`（严禁重复累加） |

### 4.2 首批 2026-12 在售活跃模型清单（`data/models.json`，8 款）
每条记录包含：`id`、`slug`、`displayName`、`vendor`、`lifecycle: "active"`、`requestedModel`、`resolvedModel: string | null`、`availability: "pending_gateway_verification" | "listed" | "live_verified"`、`protocols: ApiProtocol[]`、`contextWindow`、`maxOutput`、`capabilities`、`requestParamProfile`（区分 `max_tokens` vs `max_completion_tokens` vs `max_output_tokens`，禁止全模型统一发 `max_tokens`）、`officialPricing`（`inputPer1MUsd`, `outputPer1MUsd`, `currency: "USD"`, `billingMode: "token"`, `sourceUrl`, `verifiedAt: "2026-12-20"`, `tierNote`）、`capyPricing`（`inputPer1MUsd: number | null`, `outputPer1MUsd: number | null`, `currency: "USD"`, `billingMode: "token" | "per_call" | "tiered" | "unknown"`, `comparable: boolean`, `pricingStatus: "pending_sync" | "reference" | "live_synced"`, `source`, `verifiedAt`, `syncedAt`, `stale: boolean`, `note`）、`benchmarkEnabled`。

首批 8 款在售活跃模型：
1. `claude-sonnet-5-5`（Claude Sonnet 5.5，Anthropic，`["anthropic-messages", "openai-chat"]`，官方 $2.00 / $10.00 per 1M）
2. `claude-opus-5-5`（Claude Opus 5.5，Anthropic，`["anthropic-messages", "openai-chat"]`，官方 $4.00 / $20.00 per 1M）
3. `claude-haiku-5-5`（Claude Haiku 5.5，Anthropic，`["anthropic-messages", "openai-chat"]`，官方 $0.10 / $0.50 ≤100K）
4. `gpt-6.3-astra`（GPT-6.3 Astra，OpenAI，`["openai-responses", "openai-chat"]`，官方 ~$10.00 / $50.00）
5. `gpt-6.2-sol`（GPT-6.2 Sol，OpenAI，`["openai-responses", "openai-chat"]`，官方 ~$2.00 / $10.00）
6. `gpt-6-luna`（GPT-6 Luna，OpenAI，`["openai-responses", "openai-chat"]`，官方 ~$0.10 / $0.50）
7. `gemini-4-carbon`（Gemini 4 Carbon，Google，`["openai-chat"]`，官方 ~$2.00 / $15.00 参考）
8. `deepseek-v4-pro`（DeepSeek-V4 Pro，DeepSeek，`["openai-chat"]`，官方峰值 $1.32 / $3.96，非峰值半价）

### 4.3 6 大活跃 AI 客户端矩阵（`data/clients.json`）
已撤出已于 2026-05-15 停运归档的 Roo Code（改为保留独立历史迁移页 `/fix/roo-code-archived-migration/` 引导迁移至 Cline / Claude Code / Codex CLI）。

| 客户端 | 协议 (`primaryProtocol`) | 准确配置契约 | 验证状态与范围说明 |
| :--- | :--- | :--- | :--- |
| **Cursor** | `openai-chat` | Settings → Models → OpenAI API Key + Override OpenAI Base URL (`https://api.capy.top/v1`) + 手动添加精确 Model ID | 明确说明仅覆盖已验证的 Chat 场景，不承诺 Tab 补全/Agent/推理专有通道全部兼容，并提示请求可能经由客户端服务商服务器 |
| **Claude Code** | `anthropic-messages` | `ANTHROPIC_BASE_URL="https://api.capy.top"`（根地址）、`ANTHROPIC_MODEL="<id>"`，按网关鉴权二选一设置 `ANTHROPIC_AUTH_TOKEN`（发 Bearer）或 `ANTHROPIC_API_KEY`（发 `X-Api-Key`），提示清理冲突旧凭证 | 仅与支持 `anthropic-messages` 的 Claude 5.5 系列配对，注明需验证流式、工具调用与辅助请求 |
| **Codex CLI** | `openai-responses` | `~/.codex/config.toml` 顶层写 `model = "<id>"` 与 `model_provider = "capy"`，配置 `[model_providers.capy]` 含 `name`、`base_url = "https://api.capy.top/v1"`、`env_key = "CAPY_API_KEY"`（环境变量名，非密钥明文）、`wire_api = "responses"` | 仅与支持 `openai-responses` 的 GPT-6 系列配对；冒烟测试必须直打 `/v1/responses`，严禁用 Chat Completions 替代 |
| **Cline** | `openai-chat` | Provider 选 `OpenAI Compatible`，填写 Base URL (`https://api.capy.top/v1`)、API Key 与精确 Model ID | 注明按版本验证工具调用与视觉/推理能力；Anthropic 自定义网关单独说明 |
| **Cherry Studio** | `openai-chat` | 设置 → 模型服务 → 添加自定义 OpenAI 兼容服务（分字段安全复制 Base URL、API Key、模型 ID；注明 `/v1` 补全差异） | **禁用含真实 Key 的 `cherrystudio://` Deep Link**，页面显式说明 Cherry Studio 协议日志与查询串安全风险 |
| **Open WebUI** | `openai-chat` | 单连接：`OPENAI_API_BASE_URL` + `OPENAI_API_KEY`；多连接：复数变量 `OPENAI_API_BASE_URLS` / `OPENAI_API_KEYS` 分号对齐；**必须同步提供 Admin Panel UI 路径**（因持久化 DB 配置会覆盖环境变量） | 适用于团队自托管统一网关 |

> 页面总数**严格由兼容矩阵动态推导**（`getCompatibleSetupPairs()`），不在文档或测试中硬编码固定页数。每个接入页必须包含独立客户端配置步骤、协议级版本限制、差异化排错与对应协议的 `curl.exe` / `curl` 冒烟命令。

### 4.4 合规报错救急与迁移页（`data/errors.json`，8 页）
1. `openai-429-insufficient-quota`（OpenAI 429 额度/限流排查与备选网关切换）
2. `anthropic-account-billing-verification`（Anthropic 账号审核/支付方式失败：先官方申诉与账单排查，再提供多模型聚合网关容灾方案）
3. `openai-403-region-restrictions`（OpenAI 403 地区不可用：先说明官方支持区域核验，再说明面向合规开发者的聚合中转接入方式）
4. `claude-code-529-overloaded-timeout`（Claude Code 529 过载与流式超时排查）
5. `cursor-custom-api-key-model-not-found`（Cursor 自定义 Base URL / Model Not Found 排查）
6. `gemini-api-region-quota-errors`（Gemini API 地区与配额报错排查）
7. `deepseek-api-server-busy-timeout`（DeepSeek 官方服务器繁忙与超时容灾）
8. `roo-code-archived-migration`（Roo Code 2026-05-15 停运归档迁移指南：平滑迁移至 Cline / Claude Code / Codex CLI）

---

## 5. 自动化脚本与核心模块契约

### 5.1 `src/lib/sse-parser.ts` + `src/lib/benchmark-core.ts` + `scripts/run-benchmark.ts`
- **流式解析**：`TextDecoder("utf-8")` 带 `{ stream: true }`，跨 chunk 拼接缓冲，按 `\r\n\r\n` / `\n\n` 分帧，支持多行 `data:` 合并、`:` 心跳注释、空 delta、中文 UTF-8 跨 chunk 拆包、单 chunk 多事件。
- **三协议支持**：严格按 §4.1 规则提取首有效文本（忽略 role / thinking / tool_call 参数 / heartbeat）、识别正常终止帧与最终 `usage`；EOF 提前断流、HTTP 200 内嵌 `error` 事件、`response.failed` / `response.incomplete`、超时、无有效文本均判失败。
- **TTFT 与 TPS 口径**：
  - 使用单调时钟 `performance.now()` 计算 `ttftMs`（请求发出 → 首有效文本 delta）与 `totalMs`（请求发出 → 正常结束）。
  - `e2eTps = outputTokens / (totalMs / 1000)`、`genTps = outputTokens > 1 && genDurationMs > 0 ? (outputTokens - 1) / (genDurationMs / 1000) : null`（单 chunk、零时长、缺 `usage` 时必须为 `null`，严禁伪造）。
  - 字符速率另存为 `estimatedCharsPerSec`，永不混入真实 TPS。
- **状态机与白名单错误落盘**：
  - `status`: 全部计划模型有成功样本 → `"measured"`；部分成功部分失败 → `"partial"`；全部失败且无历史有效快照 → `"unmeasured"`；全部失败但有历史有效快照 → 保留历史快照并标 `stale: true`、`lastAttemptAt`。
  - 每模型记录 `attempted`, `succeeded`, `failed`, `errorCode`（仅允许白名单枚举：`AUTH_FAILED | RATE_LIMITED | TIMEOUT | UPSTREAM_HTTP_ERROR | STREAM_ERROR | TRUNCATED_STREAM | NETWORK_ERROR | INVALID_RESPONSE | UNSUPPORTED_PROTOCOL`），严禁落盘原始响应、请求头、完整 URL 或堆栈。
- **`--dry-run`**：断言零 `fetch` 网络调用、零文件写入。

### 5.2 `src/lib/pricing-sync-core.ts` + `scripts/sync-pricing.ts`
- 严格区分 `CAPY_ACCESS_TOKEN`（配合 `CAPY_USER_ID` 发 `New-Api-User` 请求 `/api/pricing`）与 `CAPY_API_KEY`（仅请求 `/v1/models` 同步 `availability: "listed"`，绝不置 `live_synced`）。
- 仅校验目标 Base URL 为受控 HTTPS 公网 Origin 后才发送凭证；`/api/status` 仅作可选诊断。
- 映射 New API `quota_type`、`model_ratio`、`completion_ratio`、`model_price`、`group_ratio`、`enable_groups`；仅对 `quota_type === 0`（按 Token 计费）且在公开默认分组下可确定倍率/币种的模型换算为可比 USD/1M 价；按次计费（`quota_type === 1`）或未知模式标 `billingMode: "per_call" | "unknown"`、`comparable: false`。
- 401/403/429/5xx、HTML 登录页、`success: false`、空数据、结构漂移均保留上次有效价格且不破坏原文件；`--strict` 时非 0 退出。

### 5.3 `src/lib/secret-scanner.ts` + `scripts/check-secrets.ts`
- 覆盖规则：`sk-[A-Za-z0-9_-]{20,}`、`sk-ant-[A-Za-z0-9_-]{20,}`、`ghp_[A-Za-z0-9]{20,}`、`github_pat_[A-Za-z0-9_]{20,}`、`ghs_[A-Za-z0-9]{20,}`、`AIza[0-9A-Za-z_-]{30,}`、`AKIA[0-9A-Z]{16}`、JWT（`eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}`）、非占位符 `Authorization: Bearer ...` / `Cookie:` / URL query `api_key=` / `token=` 赋值。
- 报告格式严格仅输出 `relativePath:lineNumber [ruleId]`，**永不回显匹配到的敏感值**。
- 单元测试全部通过运行期字符串拼接构造合成测试样本，严禁整目录白名单。

### 5.4 `scripts/verify-dist.ts` & CI 工作流（`.github/workflows/`）
- `verify-dist.ts` 校验：
  - 按 `getCompatibleSetupPairs()` + `errors` + 核心页动态断言所有 HTML 产物存在；
  - `dist/404.html`、`dist/robots.txt`（无尾斜杠）、`dist/llms.txt`、`dist/llms-full.txt`、`dist/SKILL.md`、`dist/pricing.json`、`dist/.well-known/agent.json`、`dist/sitemap-index.xml` 存在且格式合法；
  - 解析 `sitemap-index.xml` 下全部分片 XML，与全部可索引页面 canonical 集合做**双向精确比对**（基于 `new URL()` 比较 Origin 与 Pathname，而非字符串前缀）；
  - 每页有唯一非空 `<title>`、`<meta name="description">`、合法可解析 JSON-LD、零 `fonts.googleapis.com`/`fonts.gstatic.com`、零非法未转义 `</script>`。
- CI 闭环（整合 P0-08）：
  - `ci-deploy.yml`：支持 `pull_request`（只读、零生产 Secret）、`push`（`main`）与 `workflow_call`；完整执行 `npm ci` → `npm run check`（含数据校验、源码单测、Agent 文件生成与幂等检查、类型检查含 `astro check`、构建、`verify-dist`、密钥扫描）；仅在 `main` 且配置了 `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` 时部署 Cloudflare Pages。
  - `hourly-metrics.yml`：非整点 Cron（`23 * * * *`）+ `workflow_dispatch`，配置全局超时与与部署共享并发锁；缺少 Secret 安全跳过；语义数据有实质变化才暂存指定 `data/` 与 `public/` 文件提交，并在同一工作流中直接调用 `ci-deploy.yml` 完成构建部署（解决 `GITHUB_TOKEN` 推送不触发 `push` 工作流的问题）。

---

## 6. 飞轮 4：`specs/muse-capy-top-integration.md` 严苛隔离条款

1. 仅输出静态 Markdown 规格文档，严禁访问或改动 Muse 部署脚本、`capy.top` 主站源码、KV、DNS 或主站生产项目。
2. 三处导流（`/token/` CTA、AI 助手底部提示、`capy.top/llms.txt` 互链）仅允许纯静态链接与纯文本，禁止新增 iframe、fetch、预加载、第三方统计或跨域资源。
3. 不放宽 `capy.top` 现有 CSP；由 Muse 走现有 CSP、链接白名单、HTML 校验与部署门禁验证，任意不通过直接撤回对应导流位。
4. `capy.top/llms.txt` 使用纯 Markdown 链接，UTM 参数仅用于人工点击导流，绝不写入 canonical 或机器发现 URL。
5. AI 助手底部文案默认采用中性表述（`开发者 API 接入文档 · docs.capy.top`），仅在运营确认主站 AI 助手实际由卡皮词元直供后方可启用「由卡皮词元提供」字样。
6. 附带上线前验证（目标页 200、无 CSP 报错、无新增外部请求）与一键撤销 3 处改动的回滚清单。

---

## 7. 验收门禁与后续阶段

- **Stage 3（编码实现 — Codex `gpt-6.3-astra`, `reasoningEffort: "high"`）**：按本定稿规格完成全部代码、数据、脚本、Muse 规格与 7 组自动化测试；完成后由协调者本地独立复跑全量 `npm.cmd run check`、幂等校验与构建验收。
- **Stage 4（老法师全局独立终审 — Codex `gpt-6.3-astra`, `reasoningEffort: "xhigh"`）**：全局只读审计代码、安全红线、构建产物与测试覆盖；无阻塞 Bug 即放行，小问题由协调者直接修完复验后交付。
