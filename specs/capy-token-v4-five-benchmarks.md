# Capy Token V4 — Five-Benchmark Bold Architectural Redesign Specification (FINALIZED AFTER STAGE 2 REVIEW)

## 0. Root Diagnosis of V3 Failures (Must Never Recur)
1. **Duplicate code-tab workbenches on `/`**: V3 stacked `ApiShowcase.astro` AND `QuickstartBuilder.astro` on the same homepage.
2. **Duplicate links & timid monochrome template**: Every section repeated `1px top line + small 28px heading + dark box`; `浏览全部 45 款模型与筛选目录 →` appeared twice around a 5-row table.
3. **Bloated 6-link top navbar**: `概览 | 模型目录 | 客户端接入 | 故障排查 | 运行状态 | 企业方案` diluted hierarchy.
4. **Broken `mask-image` asset rendering**: CSS `mask-image: radial-gradient(...)` caused software-rasterized headless Chromium to render black voids instead of `hardware-node.webp` and `capy-editorial.webp`.
5. **Uneven secondary pages**: `/setup/`, `/enterprise/`, `/aff/`, `/fix/`, `/status/` were thin compared to `/` and `/pricing/`.

---

## 1. Hard Engineering, Security & Compliance Contracts (Non-Negotiable)
All 9 checks in `npm run check` MUST pass with zero weakening of existing tests:
1. **`scripts/verify-dist.ts` & Cross-Page Link Rules**:
   - Exact **49 canonical URLs** + `404.html`, `sitemap-index.xml`, `robots.txt`, `llms.txt`, `llms-full.txt`, `pricing.json`, `SKILL.md`, `.well-known/agent.json`.
   - **CRITICAL**: `verify-dist.ts:178-185` treats every cross-page `<a href="/token/...">` as a literal disk path! Therefore ALL cross-page links MUST be pure paths without `?` or `#` (e.g. `/token/pricing/`, `/token/enterprise/`, `/token/setup/claude-code/claude-sonnet-5-5/`). Same-page anchors (`#calculator`, `#inquiry`) are allowed ONLY when that exact `id` exists on the SAME page!
   - Zero external fonts (`fonts.googleapis.com`, `fonts.gstatic.com`), zero `cherrystudio://`, zero inline `<script>` beyond `application/ld+json` and the single exact `CodeBlock` copy snippet.
   - All `<img>`, `<link rel="stylesheet">`, `<script src>` paths start with `/token/` and exist non-empty in `dist/`.
   - Note: `scripts/build-worker.ts` hashes `shell-client.js` and `inquiry-client.js` only; keep existing external module entrypoints intact. Do NOT claim runtime HTTP CSP header verification from static build allowlist checks.
2. **`tests/dist-smoke.test.ts` & `tests/config-builder.test.ts` Contracts**:
   - `/` MUST render `QuickstartBuilder` with `#client`, `#model`, `#auth`, `#key` (`type="password"`, `autocomplete="off"`), `#reveal`, 5 `[data-view]` buttons in exact original order (preserving exact `curl.exe` text), 3 `[data-field]` buttons in exact original order, and **zero `<form>` tags**.
   - **CRITICAL `CodeBlock` & `<pre>` ORDER**: `dist-smoke.test.ts:40-62` mutates the exact `CodeBlock` inline copy script on `/` and asserts `inspectPage` throws, and `get('pre')` asserts `QuickstartBuilder`'s `<pre>`. Therefore:
     - Preserve original `CodeBlock.astro` (`[data-snippet]`, `<pre><code>...</code></pre>`, exact inline copy script) as the left pane of `QuickstartBuilder` AND as the FIRST `<pre>` on `/`!
     - Scope `QuickstartBuilder`'s left-pane DOM write to `[data-snippet] pre code` (NEVER bare `root.querySelector('code')`!) so it never overwrites the right-hand wire preview.
     - Right-hand wire preview MUST use `<div class="code-canvas" data-wire-preview><code>...</code></div>` (NEVER `<pre>`!).
   - **`config-builder.test.ts:94-101` Static Security Regex**: Keep `QuickstartBuilder.astro` and its script 100% free of HTML sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`), network (`fetch`, `XMLHttpRequest`, `sendBeacon`), storage (`localStorage`, `sessionStorage`, `indexedDB`), cookies (`document.cookie`), `console.*`, `<form>`, and URL manipulation (`location`, `history`). Preserve invalid paste clearing old key, invalid input disabling `[data-field="2"]`, `pagehide` clearing, and only writing the real key via explicit `[data-field="2"]` clipboard click.
   - Preserve all 34 setup detail pages' SSR options, exact `client.steps.length` `<ol><li>` count, `model.troubleshooting`, `client.scope`, and `<details>` dual-platform curl examples.
3. **Exact Three-Protocol Wire & SSE Termination Rules (`src/lib/sse-parser.ts`)**:
   - The right-hand static wire preview in `QuickstartBuilder` MUST dynamically synchronize with the selected client/model's `primaryProtocol`, `requestedModel`, and `auth` mode (reusing `endpoints` from `src/lib/config-builder.ts`), be clearly badged `静态格式样例`, and NEVER call `.trim()` to strip the mandatory SSE trailing blank line `\n\n`:
     - `openai-chat` (`POST /v1/chat/completions`) → ends with `data: [DONE]\n\n`
     - `openai-responses` (`POST /v1/responses`) → ends with `event: response.completed\ndata: {...}\n\n`
     - `anthropic-messages` (`POST /v1/messages`) → ends with `event: message_stop\ndata: {"type":"message_stop"}\n\n`
   - Never claim all clients use `/v1` — explicitly note Claude Code uses API root `https://api.capy.top` while OpenAI-compatible clients use `https://api.capy.top/v1`.
4. **Dynamic Catalog Pricing & Honest Comparability Rules**:
   - Zero hardcoded model counts, prices, discounts, or savings percentages. Derive ALL numbers dynamically from `data/catalog.json` and `data/models.json`.
   - Exact real model IDs for Homepage Flagship Cards: `claude-sonnet-5-5`, `claude-opus-5-5`, `gpt-6.3-astra`, `deepseek-v4.1-flash`.
   - Per-call image stats MUST filter strictly on `m.category === 'image' && m.billing === 'per_call'`, then group by JPG/PNG and preserve exact decimal precision (`0.08855`, `0.04875` — never truncate with `.toFixed(4)`).
   - **Honest Official Comparison Scope**: Distinguish dynamically between:
     - `estimatorChatCount` (currently 35 estimable chat models),
     - `referencePriceCount` (currently 8 models with official reference prices),
     - `comparableFixedCount` (currently 3 models where `capyPricing.comparable === true` supporting direct fixed-tier monthly difference comparison).
   - Fix `CostCalculator.astro` so non-comparable / tiered models NEVER display a misleading single "节省" amount — display only the honest tiered range and billing note, while `comparable === true` fixed models display the exact difference.
5. **Asset Reliability & ZERO CSS `mask-image` Rule**:
   - Remove ALL `mask-image` and `-webkit-mask-image` declarations from the ENTIRE `src/styles/global.css` (footer emblem, inquiry visual, hero prism, topo-lines, all pseudo-elements).
   - NEVER put `loading="lazy"` on `hero-prism.webp`, `hardware-node.webp`, or `capy-editorial.webp`.
   - Frame visuals with clean architectural borders, obsidian `#07080a` backgrounds, corner calibration ticks, and subtle CSS `::after` inset vignette overlays (which always render 100% reliably in GPU and software rasterizers).
   - Zero duplicate image on the same page:
     - `hero-prism.webp`: Homepage Act 1 Hero right stage ONLY.
     - `hardware-node.webp`: Homepage Act 4B Hardware Stage + `/enterprise/` Hero right stage ONLY. Add `showVisual?: boolean` (default `false`) to `InquiryForm.astro` so `InquiryForm` never duplicates `hardware-node.webp`.
     - `capy-editorial.webp`: Global `<footer>` brand portrait on all pages EXCEPT `/aff/`, where `/aff/` Hero displays `capy-editorial.webp` proudly and `/aff/` passes `footerUseMark={true}` to `BaseLayout` (showing crisp `capy-mark.svg` in `/aff/`'s footer instead — zero same-page image duplication!).
     - `topo-lines.svg`: Subtle CSS architectural background pattern (exempt as global surface texture, zero `mask-image`).
6. **Honest Commercial Claims & 4-State Telemetry**:
   - NEVER claim unverified `ZERO LOGGING` on `/enterprise/` — use verified capabilities (`专属分组费率 · 多协议原生透传 · 工程师 1 对 1 支持`).
   - `/status/` MUST honestly render all 4 states (`unmeasured` / `partial` / `measured` / `stale`) from `data/benchmarks.latest.json`. When `unmeasured`, NEVER show a fake green "all systems operational" badge.

---

## 2. Top Navigation Simplification & Bold Visual System

### 2.1 Top Navigation (`BaseLayout.astro`)
- **Logo (left)**: `capy. TOKEN` → `/token/` (replaces redundant `概览` nav link).
- **Primary Nav (center — ONLY 3 decisive links)**:
  1. `模型与价格` (`/token/pricing/`)
  2. `接入文档` (`/token/setup/`)
  3. `企业方案` (`/token/enterprise/`)
- **Utilities (right)**: `主站 ↗` (`https://capy.top/`) · Theme toggle · `获取 API Key →`.
- **Footer (3 columns — all 49 canonical pages & discovery endpoints reachable)**:
  - Col 1 `模型与开发`: 模型与价格 (`/pricing/`), 客户端接入 (`/setup/`), 故障排查 (`/fix/`), 运行状态 (`/status/`).
  - Col 2 `商业与合作`: 企业与私有部署 (`/enterprise/`), 开发者返佣 (`/aff/`), 控制台登录, GitHub 开源.
  - Col 3 `Capy 生态`: AI 创投资本情报, 全球机构名录, 资本信号追踪, `llms.txt · Agent 索引`.

### 2.2 Bold Architectural Surface & WCAG Contrast System
- **Dark Theme (default)**:
  - `--bg`: `#07080a`
  - `--surface-elevated`: `#101216`
  - `--surface-contrast`: `#14171d`
  - `--accent`: `#ff8a24` (text accent on `#07080a` = `8.75:1`; primary button `#140802` on `#ff8a24` = `8.30:1`)
  - `--line`: `rgba(255, 255, 255, 0.10)` · `--line-strong`: `rgba(255, 255, 255, 0.18)`
- **Light Theme (`[data-theme='light']`)**:
  - `--bg`: `#f7f6f3` (warm Swiss architectural gallery ivory)
  - `--surface-elevated`: `#ffffff`
  - `--surface-contrast`: `#ece9e2`
  - `--accent`: `#ad4800` (WCAG AA **`5.49:1`** on `#f7f6f3` and **`5.95:1`** on `#ffffff`! Solid primary CTA keeps `#140802` on `#ff8a24` = `8.30:1`).
- **Bold Typography Scale**:
  - Hero H1: `clamp(3.0rem, 5.6vw, 4.75rem)`, `line-height: 1.04`, `letter-spacing: -0.04em`, `font-weight: 800`.
  - Editorial Manifesto: `clamp(1.75rem, 3.0vw, 2.5rem)`, `line-height: 1.34`, `letter-spacing: -0.025em`, `font-weight: 500`.
  - Section H2: `clamp(1.85rem, 3.0vw, 2.45rem)`, `line-height: 1.14`, `letter-spacing: -0.03em`.
  - All numbers/rates/tokens: `font-variant-numeric: tabular-nums`.

---

## 3. Page-by-Page 5-Benchmark Blueprint

### Page 1: 首页 `/` (`src/pages/index.astro`)
**Remove `ApiShowcase.astro` completely** (and clean unused `data-api-showcase` / `demo-*` code from `src/lib/shell-client.ts` and `src/styles/global.css`).

1. **Act 1 — Bold Hero + Real Ecosystem Grid (`Together AI × fal.ai × Baseten`)**:
   - Full-bleed atmospheric obsidian stage with subtle `topo-lines.svg` texture (NO `mask-image`) + warm radial spotlight behind right visual.
   - Left (56%):
     - Mono status kicker: `OPENAI · ANTHROPIC · {catalog.length} MODELS`
     - Giant 2-line H1: `一个接口，` / `直连 {catalog.length} 款模型。`
     - Dynamic pricing lead computed from `catalog.json` (complete `labelOf` handling for Claude Sonnet 5.5, Claude Opus 5.5, GPT-6.2 Sol).
     - CTA pair: `获取 API Key →` (primary solid) + `浏览模型与价格` (`/token/pricing/`, secondary outline — avoids duplicating `/enterprise/` CTA from Act 4B!).
   - Right (44%):
     - Crisp architectural `hero-prism.webp` stage with **3 floating Together-AI-style mono callout badges** (`{catalog.length} MODELS LIVE`, `{maxRefTps} t/s PEAK REF`, `3 WIRE PROTOCOLS`).
   - Bottom of Act 1 — **Baseten-style Real Ecosystem Strip**:
     - Left group (`模型厂商`): ONLY the 4 real in-catalog vendors (`Anthropic`, `OpenAI`, `Google`, `DeepSeek`) with official `VendorMark` SVGs.
     - Right group (`主流客户端`): All 6 real supported clients (`Claude Code`, `Codex CLI`, `Cursor`, `Cline`, `Cherry Studio`, `Open WebUI`), each linking directly to its own top compatible `/setup/<client>/<model>/` detail page (zero duplicate `/setup/` links!).

2. **Act 2 — ONE Single Unified Replicate-Style Interactive Stage (`Replicate`)**:
   - Powered exclusively by upgraded `QuickstartBuilder.astro` — the ONLY code/config workbench on `/`.
   - Top controls bar: `#client`, `#model`, conditional `#auth`, local-only `#key` (`type="password"`, `autocomplete="off"`) + `#reveal` button (all zero `<form>`).
   - Format tab bar (`[data-view]` in exact order: `配置文件 | Bash | PowerShell | curl | curl.exe`) + quick-copy buttons (`[data-field="0|1|2"]`: `复制 Base URL` / `复制 Model ID` / `复制 API Key`) + direct link to full setup guide.
   - **2-Column Replicate Split Canvas (58% / 42% desktop)**:
     - Left pane: Original `CodeBlock` (`[data-snippet] pre code`) — FIRST `<pre>` on `/`!
     - Right pane: `<div class="code-canvas wire-preview" data-wire-preview>` (NOT a `<pre>`) displaying protocol endpoint (`POST /v1/chat/completions` | `POST /v1/responses` | `POST /v1/messages`), `静态格式样例` badge, and exact protocol-accurate SSE response ending with `\n\n` (`data: [DONE]\n\n` | `event: response.completed\n...\n\n` | `event: message_stop\n...\n\n`). Dynamically updates when `#client` or `#model` changes!

3. **Act 3 — Flagship Model Grid + fal.ai Multimodal Studio Showcase (`Together AI × fal.ai × OpenRouter`)**:
   - Split header: `主力模型与透明公开价` + **ONE** link `进入 {catalog.length} 款完整目录与估算器 →` (`/token/pricing/`).
   - **4-Column Flagship Card Grid**: Dynamically looked up by exact IDs `claude-sonnet-5-5`, `claude-opus-5-5`, `gpt-6.3-astra`, `deepseek-v4.1-flash`. Each card displays official `VendorMark`, discount/billing pill, model ID, channel, exact full-precision input/output pricing, console reference `t/s`, and direct `接入 →` link to its compatible setup page.
   - **Act 3B — fal.ai-Inspired Multimodal & Image Generation Strip**:
     - Elevated dark-contrast architectural showcase card pairing **real catalog per-call image data** (`category === 'image' && billing === 'per_call'`, showing dynamic count `10 款按次生图模型`, exact JPG & PNG per-call price ranges with full precision, flagship image models like `gemini-nano-banana-2.1-jpg` / `gemini-nano-banana-2.1-png`, and clear `按次计费 · 无需折算词元` breakdown) with a stark visual format preview strip (aspect/format spec badges `JPG` / `PNG` / `MULTIMODAL`, NO broken masks) and single link to `/pricing/`.

4. **Act 4 — Baseten Editorial Manifesto + Private Compute Hardware Stage (`Baseten`)**:
   - **4A — Editorial Manifesto Band**: Oversized architectural statement over subtle `topo-lines.svg` texture:
     > 「把多厂商协议、高并发调度与透明账单收进同一条基础设施——研发团队专注交付产品，其余交给卡皮词元。」
   - **4B — Asymmetric Hardware & Private Deployment Stage (`hardware-node.webp`)**:
     - Left (48%): Large, sharp obsidian-framed `hardware-node.webp` (`aspect-ratio: 16/10`, eager load, NO `mask-image`, subtle hairline border + corner calibration marks) with bottom technical caption (`DEDICATED ROUTING · MULTI-PROTOCOL · TEAM QUOTA`).
     - Right (52%): `私有化网关与团队高并发` + 3 crisp architectural capability items (`专属分组费率` / `多协议原生透传` / `工程师 1 对 1 上线支持`) + single primary link `查看企业与私有部署方案 →` (`/token/enterprise/`).

5. **Act 5 — Quiet Integrated Team Inquiry (`#inquiry`)**:
   - Clean 2-column `<div id="inquiry"><InquiryForm showVisual={false} ... /></div>`.

---

### Page 2: 模型与价格 `/pricing/` (`src/pages/pricing.astro`) — `OpenRouter /models`
- Bold OpenRouter-style header + dynamic 4-stat KPI strip (`{catalog.length} 款在售模型`, `{chatCount} 款对话模型`, `{perCallImageCount} 款按次生图`, `1 Ⓥ = $1.00 公开参考换算`) + same-page anchor `跳至月度成本估算 ↓` (`#calculator`).
- Full `ModelCatalog.astro` with sticky facet sidebar, search bar, `List | Table` toggle, official `VendorMark` SVGs, exact catalog precision, and direct setup links.
- Clean `#calculator` section wrapping upgraded `CostCalculator.astro` with honest dynamic coverage copy (explicitly separating estimable chat models, models with official reference prices, and fixed-rate models supporting direct monthly difference comparison).

---

### Page 3: 接入文档 `/setup/` (`src/pages/setup/index.astro` & `setup/[client]/[model].astro`) — `Replicate × Baseten Docs`
- Bold 2-column Developer Hub header + **3-Step Integration Rail** (`01 获取 API Key` · `02 按协议填入入口地址（OpenAI 兼容填 /v1，Claude Code 填根地址）` · `03 复制终端命令验证流式返回`).
- Interactive protocol filter tabs (`全部协议` / `OpenAI Chat` / `OpenAI Responses` / `Anthropic Messages`).
- **2-Column Architectural Client Card Grid**: Each of the 6 clients in a structured card showing protocol badge, config path, scope summary, and clean model links to all 34 setup pages.
- **Bottom Operations Cross-Link Band**: 2 high-craft architectural cards linking to **生产故障排查手册 (`/fix/`)** and **协议吞吐与探针状态 (`/status/`)**.
- Detail pages (`setup/[client]/[model].astro`): inherit upgraded Replicate-style `QuickstartBuilder` while preserving all SSR assertions (`client.steps.length`, `model.troubleshooting`, `client.scope`, `<details>` dual-platform curl).

---

### Page 4: 企业与私有部署 `/enterprise/` (`src/pages/enterprise.astro`) — `Baseten Enterprise`
- **2-Column Architectural Hero**: Left = `企业高并发与私有化部署` + clear audience copy + CTAs (`预约架构咨询 ↓` to `#inquiry`, `估算团队成本 →` to `/token/pricing/`); Right = **Large proud `hardware-node.webp` architectural centerpiece** with verified spec bar (`DEDICATED TIERS · MULTI-PROTOCOL · 1v1 ENGINEER` — NO unverified `ZERO LOGGING`).
- **4-Card Infrastructure Grid** (`01 专属分组费率`, `02 多协议原生透传`, `03 独立配额与高并发`, `04 私有网关与 1 对 1 支持`).
- **3-Tier Scale Matrix** (`成长研发团队 $500–$2,000/月`, `规模化 AI 产品 $2,000+/月`, `私有化 / 定制接入`) with clear scope boundaries.
- `<div id="inquiry"><InquiryForm showVisual={false} ... /></div>`.

---

### Page 5: 返佣合作 `/aff/` (`src/pages/aff.astro`) — Editorial Partner Showcase
- Passes `footerUseMark={true}` to `BaseLayout` (prevents same-page duplication of `capy-editorial.webp`).
- **2-Column Editorial Hero**: Left = `开发者返佣合作` (clean single-line wrap) + creator/community proposition + CTA (`申请返佣与体验配额 ↓` to `#inquiry`); Right = **Proud framed `capy-editorial.webp` architectural portrait** (eager load, NO `mask-image`) on obsidian + `topo-lines.svg` backdrop.
- **Partner Program Grid (4 structured blocks)**: 适用对象与申请条件 / 现成转化素材 / 独立邀请归因与结算说明 / 联名体验配额.
- **3-Step Onboarding Strip**: `01 提交渠道主页` → `02 开通专属邀请码与配额` → `03 持续消耗分成结算`.
- `<div id="inquiry"><InquiryForm defaultIntent="aff" showVisual={false} ... /></div>`.

---

### Page 6 & 7: 故障排查 `/fix/` (`fix/index.astro`, `fix/[slug].astro`) & 运行状态 `/status/` (`status.astro`)
- **`/fix/`**: Bold ops header + **complete taxonomy summary covering ALL 8 real error runbooks from `data/errors.json`** (grouped dynamically by category/code) + crisp incident cards + cross-links to `/setup/` and `/status/`.
- **`/status/`**: Bold telemetry header with honest 4-state `StatusBadge` (`unmeasured` / `partial` / `measured` / `stale` — NEVER green when unmeasured) + 4 tabular KPI cards + high-craft throughput bar table + transparent sampling methodology & update cadence panel explaining console reference throughput vs. live streaming probe snapshots.

---

## 4. Verification & Acceptance Checklist
1. `npm run check` passes 100% untouched (36/36 unit tests, 0 TS/Astro errors, 49 canonical URLs + 404 + `llms-full.txt`, 5/5 `dist-smoke`, secret scan clean).
2. Programmatic reachability check confirms all 49 canonical pages remain reachable from `/` via static `<a>` links with the 3-link top nav.
3. All 3 wire protocols (`openai-chat`, `openai-responses`, `anthropic-messages`) dynamically update the right-hand preview in `QuickstartBuilder` with exact protocol-compliant SSE termination + trailing `\n\n`.
4. `CostCalculator` displays direct monthly difference ONLY for `capyPricing.comparable === true` fixed models and honest tiered range + billing note for non-comparable tiered models.
5. Zero CSS `mask-image` / `-webkit-mask-image` anywhere in `src/styles/global.css`; zero `loading="lazy"` on hero/hardware/emblem images.
6. Headless Edge visual inspection at `1440px` across ALL 7 page templates (Home dark & light, Pricing, Setup index + 1 setup detail page, Enterprise, Aff, Fix index + 1 fix detail page, Status) + `390px` mobile homepage.
7. Independent Read-Only Final Audit by `Codex / GPT-6.2 Sol (Ultra)` returns `PASS` prior to push & deploy.
