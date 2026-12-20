# Capy Token V6 — Product-First, Visually Unified, Human-Clear Redesign Spec

## 0. Four Core Defects Solved in V6 (Direct User Critique)
1. **Visual Asset Clash ("四种画风打架")**:
   - V5 mixed a generic 3D glass prism (`hero-prism.webp`), a photorealistic matte-black CNC box (`hardware-node.webp`), a 2D editorial Capybara (`capy-editorial.webp`), and a tiny circular footer avatar that flipped to a cartoon SVG (`capy-mark.svg`) on `/aff/`.
   - **V6 Cure**:
     - **Header & Footer across ALL 49 pages**: Pure, ultra-clean typographic **`capy. TOKEN`** English wordmark ONLY. **ZERO tiny circular avatar, ZERO cartoon SVG swap, ZERO `footerUseMark` inconsistency!**
     - **DELETE `hero-prism.webp` from `/`** (and remove unused `public/brand/hero-prism.webp` only if unreferenced — or keep asset clean without rendering it on `/`; check `verify-dist` first!). The Hero of `/` becomes **Product-First** (centered bold headline + immediate interactive workbench right in the upper fold — just like Linear, Vercel & Replicate!).
     - **Consistent dark architectural tone**: Subtle golden topographic waves (`topo-lines.svg`) + warm obsidian light atmosphere as the unified canvas across all pages. Use `hardware-node.webp` ONLY for the Private/Dedicated Infrastructure showcase (`/` closing band + `/enterprise/`), and keep `/aff/` purely typographic & architectural (NO clashing 2D flat illustration next to photorealistic hardware — OR clean subtle monochrome contour atmosphere so the entire site shares ONE singular ultra-premium Silicon Valley AI Infra identity!).
2. **Stiff, Bureaucratic Copy ("文案像法务说明书，不便于理解与交互")**:
   - Replace stiff phrasing (`一条网关，调度 45 款模型`, `按模型组合与月耗核算分组费率`, `控制台参考 149.4 t/s`) with **clear, warm, direct customer-first Chinese** while preserving 100% factual accuracy from `data/catalog.json` & `data/models.json` (zero fake SLA, zero hardcoded counts/prices, honest `unmeasured` probe state, honest reference throughput & static preview notes).
3. **Predictable "中规中矩" Homepage + Clunky `/pricing/` & `/setup/`**:
   - **`/`**: Break out of the cliché 50/50 Hero! Use a **Centered Monumental Hero → Immediate Above-the-Fold Interactive Quickstart Studio → Asymmetric Editorial Flagship Price Showcase (highlighting real Official vs Capy savings on fixed comparable models!) → Calm 3-Pillar Value Strip → Unified Hardware & Team Consultation Stage**.
   - **`/pricing/`**: Compress the bloated 520px top header down to **~140px** (OpenRouter `/models` discipline!) so the search bar, filters, and top models appear **immediately on the first screen**! Declutter each model row (remove excess micro-boxes, align pricing numbers cleanly).
   - **`/setup/`**: Destroy the ugly "wall of 34 giant black pill cages"! Replace with a **sleek Stripe/Replicate-grade scannable integration directory**: clean compact header + inline copyable Base URLs (`https://api.capy.top/v1` and `https://api.capy.top`) + clean 2-column horizontal client rows where model links are crisp, subtle inline chips (NOT 48px-tall full-width cages!).
4. **Cheap-Looking Footer ("底部导航栏不高级")**:
   - Rebuild `<footer>` in the exact luxury minimalist style of **Linear × Vercel × Stripe**:
     - Pure `capy. TOKEN` English wordmark (NO tiny circular avatar!).
     - Refined one-line brand positioning + sleek inline copyable `api.capy.top/v1` link (borderless/ghost, NOT a clunky grey admin pill box!).
     - Generous `padding-block: 76px 40px`, wide balanced grid (`42%` left anchor + `58%` 3 airy link columns), subtle hairline top border, crisp quiet colophon bar at bottom.

---

## 1. Page-by-Page V6 Architecture & Copy Direction

### Page 1: 首页 `/` (`src/pages/index.astro`) — Product-First Monumental Flow
1. **Act 1 — Centered Monumental Hero + Immediate Interactive Workbench (Replicate × Linear × Vercel)**:
   - Full-bleed deep obsidian canvas with a soft warm radial zenith glow + whisper-quiet golden topographic contour waves (`topo-lines.svg`, `opacity: 0.14`).
   - **Centered Hero Header** (max-width `780px`, generous top breathing room `clamp(56px, 6.5vw, 96px)`):
     - Clean bold 2-line display H1 (`clamp(2.85rem, 5.2vw, 4.5rem)`, `line-height: 1.12`):
       `一个 API Key，`
       `用遍 <em>45 款</em>主流大模型。` (dynamic `catalog.length`)
     - Clear, customer-friendly 1–2 line lead (100% dynamic from `catalog.json` via `labelOf`):
       `兼容 OpenAI 与 Anthropic 协议，直接接入 Claude Code、Cursor、Codex 与 Cline。Claude Sonnet 5.5 与 Opus 5.5 固定约 4.2 折，GPT-6.2 Sol 阶梯 1.5–3 折。`
     - Centered clean CTA pair: Solid warm tangerine `免费获取 API Key →` (`border-radius: 999px`) + quiet ghost link `查看全部 45 款价格 →` (`/token/pricing/`).
   - **Immediate Ecosystem Proof Strip (directly under CTAs, compact & centered)**:
     - Single airy horizontal bar: 4 official vendor marks (`Anthropic`, `OpenAI`, `Google`, `DeepSeek`) + crisp divider + 6 real clickable clients (`Cursor (Grok Build)`, `Claude Code`, `Codex CLI`, `Cline`, `Cherry Studio`, `Open WebUI`, each linking directly to its compatible `/setup/<client>/<model>/` detail page).
   - **Hero Centerpiece — Interactive Quickstart Studio (`#setup`) IMMEDIATELY Visible Above/At Fold**:
     - Styled like a **Linear / Raycast / Replicate floating flagship studio instrument**: sleek `14px` dark glass shell (`background: #0d1015`, `border: 1px solid rgba(255,255,255,0.10)`, subtle warm top ambient rim `box-shadow: inset 0 1px 0 rgba(255,255,255,0.10), 0 32px 80px -36px rgba(0,0,0,0.9)`).
     - Clean 1-line intuitive header directly above the studio: `30 秒生成你的接入配置` + right-aligned `全部 34 组客户端指南 →` (`/token/setup/`).
     - Preserves **100%** of `QuickstartBuilder.astro` & `CodeBlock.astro` IDs, security invariants, first `<pre>` order, and 3-protocol SSE preview untouched; refines layout & spacing inside `global.css` so selectors, tabs, left code, and right SSE preview feel cohesive, uncluttered, and effortless to interact with!

2. **Act 2 — Asymmetric Editorial Pricing Showcase (`#models`)**:
   - Clean split header: `热门模型透明价目` + subtle human subtitle (`1 Ⓥ = $1.00 公开参考换算，用多少付多少，无月费捆绑`) + right link `浏览全部 45 款与月费估算 →` (`/token/pricing/`).
   - **Asymmetric 2-Zone Model Showcase (breaking the boring 4-equal-columns template!)**:
     - **Top 2 Hero Flagships (2-Column Wide Spotlight — `claude-sonnet-5-5` & `claude-opus-5-5`)**: Generous editorial cards with subtle hairline dividers, official vendor mark, crisp discount pill (`固定约 4.2 折`), large tabular input/output/cache numbers, **honest official reference price comparison** (dynamically pulled from `models.json` when `comparableFixed` is true, e.g. `官方标准档 $3 / $15` vs `卡皮公开价 Ⓥ 0.84 / Ⓥ 4.2`), reference throughput (`149.4 t/s`), and crisp `30 秒接入 →`.
     - **Bottom Row (3-Column Balanced Grid — `gpt-6.3-astra` + `deepseek-v4.1-flash` + Per-Call Image Generation Card)**:
       - Col 1: `gpt-6.3-astra` (阶梯 1.5–3 折, input/output/cache, direct setup link)
       - Col 2: `deepseek-v4.1-flash` (谷时约 3 折, `196.9 t/s` reference throughput, direct setup link)
       - Col 3: **10 款按次生图模型** (`JPG Ⓥ 0.06–0.08/次 · 每 Ⓥ1 约 12–16 张` & `PNG Ⓥ 0.1–0.12/次 · 每 Ⓥ1 约 8–10 张`, dynamic from `category === 'image' && billing === 'per_call'`, linking cleanly to `/token/pricing/`).
   - **Why this works**: Completely breaks the boring "4 equal columns + separate strip" pattern, makes savings instantly legible to a first-time visitor, and integrates chat + image models harmoniously!

3. **Act 3 — Calm 3-Pillar Value Architecture (Replaces Abstract Manifesto!)**:
   - Instead of a vague slogan, give customers **3 crystal-clear, scannable reasons teams switch** separated by clean hairlines with generous breathing room:
     1. **成本直观透明**：公开价目与官方标准档清晰对照，支持按月度词元用量提前估算账单。
     2. **常用工具零改造**：完整透传 OpenAI Chat / Responses 与 Anthropic Messages 三条协议，改一行 Base URL 即可跑通。
     3. **按量起步，随时扩容**：个人自助注册即用；月耗 $500+ 团队可直接申请专属分组费率与私有化网关。

4. **Act 4 — Unified Private Compute & Team Consultation Finale (`#inquiry`)**:
   - Clean 2-column architectural closing stage:
     - Left (46%): Borderless matte-black CNC **`hardware-node.webp`** emerging smoothly from the obsidian canvas (zero box, zero `mask-image`) + `<h2 id="closing-heading">团队高并发与私有化部署</h2>` + concise human copy (`月耗 $500+ 的 AI 产品与研发团队，按常用模型组合核算专属费率，工程师 1 对 1 协助联调并发边界与灰度上线。`) + quiet links `了解企业方案 →` (`/enterprise/`) · `开发者返佣合作 →` (`/aff/`).
     - Right (54%): `<InquiryForm hideHeading={true} showVisual={false} defaultIntent="enterprise" defaultBudget="500_2000" labelledBy="closing-heading" ... />` — ultra-clean, accessible controls (`--control-border`), zero box clutter!

---

### Page 2: 模型与价格 `/pricing/` (`src/pages/pricing.astro`) — True OpenRouter Above-the-Fold Discipline
- **Compact Single-Band Header (~140px total height instead of 520px!)**:
  - Left: `模型与价格` (`clamp(28px, 3vw, 40px)`) + crisp 1-line inline stats (`45 款在售 · 35 款对话 · 10 款按次生图 · 1 Ⓥ = $1.00 参考换算`).
  - Right: Compact clean link `月费估算器 ↓` (`#calculator`).
  - **Removes the giant 200px `<Metrics>` block above the catalog** so the **search bar, sticky filters, and top 5–6 models appear IMMEDIATELY on the first 900px screen** (exact OpenRouter `/models` UX)!
- **Cleaner Model Rows (`ModelCatalog.astro` + `global.css`)**:
  - De-box the noisy inline `TEXT → TEXT` & `复制` chrome: use subtle borderless monospace modality tag (`对话` / `生图` or crisp `T→T` / `T→IMG` text without harsh border), keep copy button clean and accessible, give prices clear tabular emphasis so scanning 45 models feels effortless!
- **Below Catalog (`#calculator`)**: Clean `CostCalculator` (preserving 100% of our audited live_synced + comparableFixed logic!) + compact conversion banner.

---

### Page 3: 客户端接入 `/setup/` (`src/pages/setup/index.astro`) — Sleek Scannable Integration Directory
- **Compact Clear Header + Inline Copyable Quickstart Strip**:
  - Left: `客户端接入指南` + concise human intro (`选择你正在使用的开发工具，30 秒生成可直接粘贴的配置文件与终端验证命令。`).
  - Right: Clean 2-line copyable endpoint bar (using existing `[data-copy-text]` from `shell-client.ts`!):
    - OpenAI 兼容入口：`https://api.capy.top/v1` `[复制]`
    - Claude Code 根地址：`https://api.capy.top` `[复制]`
- **Protocol Filter Tabs**: `全部协议 6` · `OpenAI Chat 4` · `OpenAI Responses 1` · `Anthropic Messages 1`.
- **Clean Horizontal Client Rows (DESTROYS the 34 giant black pill cages!)**:
  - Instead of 6 bulky tall boxes filled with giant 48px bordered capsules, each client is a **crisp horizontal 2-column row** separated by `1px solid var(--line)`:
    - Left (36%): Client Name (`Claude Code`, `Cursor (Grok Build)`, etc.) + subtle protocol label + config path (`~/.codex/config.toml`) + concise 1–2 line scope note.
    - Right (64%): **Compact, airy inline wrap of clean subtle model links** (`padding: 7px 14px`, soft hover surface `var(--raised)`, crisp subtle `→` glide — NOT 2-column full-width black boxes!) so ALL 6 clients and 34 setups scan effortlessly in ~1.4 screens!
- **Clean Bottom Ops Strip**: `故障排查手册（8 篇） →` (`/fix/`) · `吞吐参考与探针快照 →` (`/status/`).

---

### Page 4: 企业与私有部署 `/enterprise/` (`src/pages/enterprise.astro`)
- **Bold Clear Hero** with borderless matte-black CNC `hardware-node.webp` emerging from obsidian + human, direct copy (`团队高并发与私有化网关` — "月耗 $500+ 的 AI 产品与工程团队：按真实用量定制分组费率，支持多协议透传与私有网关接入，每笔调用账单透明可核对。") + clean CTAs (`提交团队需求 ↓` to `#inquiry` + `先估算月度成本 →` to `/pricing/`).
- **3 Clear Decision-Focused Plan Columns (Replaces thin 4-box + thin 3-row duplication!)**:
  - Combine capabilities & team scale cleanly into **3 concrete, scannable engagement tiers** (`研发团队 $500–$2,000/月` · `生产级 AI 产品 $2,000+/月` · `私有化网关 按项目评估`) with bulleted honest scope boundaries, followed directly by `#inquiry` — zero repetitive copy!

---

### Page 5, 6, 7: 返佣 `/aff/`, 排障 `/fix/`, 吞吐与探针 `/status/`
- **`/aff/`**: Pure typographic + golden contour wave architectural editorial Hero (removing the clashing 2D flat illustration `capy-editorial.webp` so the entire site has **ONE unified visual language** — pure dark architectural typography + hardware node only!) + crisp 3-step partner onboarding + clear rules + `#inquiry`.
- **`/fix/`**: Ultra-clean Stripe Runbook layout — compact header, 4-category horizontal jump bar, crisp scannable 8-runbook list with color-coded `IncidentTag`, clean bottom cross-links.
- **`/status/`**: Honest 4-state `StatusBadge` (`○ 尚未执行探针采样`), compact hairline 4-KPI bar, crisp right-aligned telemetry table, concise open methodology.

---

## 2. Luxury Minimalist Footer (`BaseLayout.astro`) — 100% Unified Across All 49 Pages
- **NO circular capybara photo, NO cartoon SVG, NO `footerUseMark` divergence!**
- Pure **`capy.` wordmark + `TOKEN`** on ALL 49 pages.
- Clean 2-zone layout (`padding-block: 72px 36px`, `border-top: 1px solid var(--line)` on the exact same `--bg` canvas):
  - Left (`max-width: 340px`): `capy. TOKEN` wordmark + serene 1-line summary (`一个 API Key 接入 {catalog.length} 款对话与生图模型，兼容 OpenAI 与 Anthropic 协议。`) + sleek borderless inline copy bar (`api.capy.top/v1` + subtle `复制` button).
  - Right: 3 clean, wide-spaced link columns (`产品与文档` / `方案与合作` / `Capy 生态`, all 49 canonical pages reachable, using `<p class="pfoot-title">` so zero heading-level skips!).
  - Bottom colophon bar: `© 2026 Capy Token` on left, `OpenAI Chat · Responses · Anthropic Messages · 1 Ⓥ = $1.00` on right.

---

## 3. Hard Engineering & Compliance Gates (100% Preserved)
- `npm run check` passes 100% untouched (36/36 unit tests, 0 TS/Astro errors, 49 canonical URLs + 404, 5/5 `dist-smoke`, secret scan clean).
- Zero `mask-image` in `src/styles/global.css`; all CSS `url(...)` keep `/token/` prefix.
- Keep `QuickstartBuilder.astro`, `CodeBlock.astro`, `CostCalculator.astro`, and all 34 setup pages' SSR step counts & security invariants untouched.
- 49/49 static reachability from `/`; zero `?`/`#` on cross-page links; all 3 inquiry pages (`/`, `/enterprise/`, `/aff/`) retain unique `#inquiry` + 7 `inq-*` controls + honeypot + module script; 50/50 HTML pages zero heading-level skips; zero horizontal overflow at 390/768/1440px in dark & light themes; WCAG AA & 1.4.11 interactive control borders (`--control-border`) preserved.
