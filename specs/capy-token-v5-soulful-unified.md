# Capy Token V5 — Soulful, De-Boxed, Unified Architectural Elevation Spec

## 0. Aesthetic Root Diagnosis of V4 (Direct User Feedback)
1. **Box-inside-box claustrophobia**: Hero prism was trapped in a white border box + corner ticks + 3 boxed floating labels; Manifesto was trapped in a grey box; Image section had a box containing 2 striped/checkerboard sub-boxes; Hardware node was trapped in another white border box + caption bar; Footer Capybara was trapped in a square grey-bordered box.
2. **Sterile micro-label clutter**: Every section had ALL-CAPS English kickers (`QUICKSTART / CONFIG & CURL`, `CUSTOM TIERS · 3 WIRE PROTOCOLS · PRIVATE GATEWAY`, `PRIVATE & TEAM INFRASTRUCTURE`, etc.), floating badges, and square `[01][02][03]` blocks — turning a soulful AI brand into a stiff compliance datasheet.
3. **Fragmented bottom half**: 5 clashing visual styles stacked in the bottom half of `/` (striped image box → grey manifesto box → framed hardware + square numbers → separate bordered inquiry form → square-framed footer).

---

## 1. The V5 Unified Aesthetic Philosophy ("One Obsidian Canvas, Zero Clutter, Pure Light & Hairlines")
Align `capy.top/token/` with the serene, soulful, high-fashion minimalism of `capy.top` main site × Linear × Apple × Together AI × Replicate:
- **De-Boxed Visuals (Zero `mask-image` — 100% GPU & software-rasterizer safe)**:
  - **NEVER wrap `hero-prism.webp`, `hardware-node.webp`, or `capy-editorial.webp` in hard white borders, `┌ ┘` corner ticks, or caption bars!**
  - Blend dark-background visuals seamlessly into the `#07080a` obsidian canvas using **multi-layered pure CSS `box-shadow: inset` edge vignette overlays (`::after`)** (`inset 0 0 42px 24px #07080a, inset 0 0 90px 36px rgba(7,8,10,0.88)`) — NO `mask-image`, ZERO rectangular hard edges, pure atmospheric emergence!
  - In **Light theme (`[data-theme='light']`)**, display dark visuals cleanly inside calm, soft-rounded (`16px`) borderless deep-obsidian gallery canvases (`box-shadow: 0 20px 50px -24px rgba(18,20,23,0.28)`) — still ZERO corner ticks, ZERO floating label boxes!
- **Purge Micro-Label & ALL-CAPS Kicker Clutter**:
  - **Remove ALL robotic ALL-CAPS English kickers** (`.eyebrow`, `.section-kicker`) across all 7 page templates (or remove them cleanly from the DOM while preserving semantic `<h1>`/`<h2>`/`<h3>` hierarchy and every tested text/ID!).
  - **Remove ALL 3 floating boxed pins** (`45 MODELS LISTED`, `196.9 t/s MAX CONSOLE REF`, `3 WIRE PROTOCOLS`) from Hero `hero-prism.webp`.
  - **Remove ALL bottom caption bars** (`CUSTOM TIERS · 3 WIRE PROTOCOLS · PRIVATE GATEWAY`) from `hardware-node.webp`.
  - **Remove ALL square `[01][02][03]` numeral boxes** and diagonal-stripe / checkerboard gimmicks.
  - Keep copy minimal, human, confident, and 100% factually dynamic from `data/catalog.json` & `data/models.json`.
- **Replace Heavy Boxes with Open Hairlines & Soft Surface Contrast**:
  - Use **generous negative space (`clamp(84px, 9vw, 132px)` vertical rhythm)** + **whisper-quiet single `1px` hairlines (`rgba(255,255,255,0.08)` dark / `#e4e1da` light)** instead of wrapping every card, manifesto, and step list in thick rectangles.
  - Keep only **ONE** elevated dark-glass instrument frame on `/` (the unified `QuickstartBuilder` workbench, styled with soft `12px` radius, hairline specular top edge, and borderless-feel inner controls).

---

## 2. Unified Homepage `/` Architecture (4 Fluid, Cohesive Acts — Zero Fragmentation!)

### Act 1 — Borderless Atmospheric Hero (`Together AI × capy.top Soul`)
- Deep obsidian canvas (`#07080a`) with whisper-quiet golden topographic contour wave (`url('/token/brand/topo-lines.svg')`, `opacity: 0.16`) and soft warm amber ambient glow behind the prism (`radial-gradient`).
- **Left (54%)**:
  - **ZERO eyebrow/kicker above H1!** Start directly with bold, serene, generous 2-line H1 (`clamp(3rem, 5.4vw, 4.65rem)`, `line-height: 1.12`, `font-weight: 700`):
    `一条网关，`
    `调度 <em>45 款</em>模型。` (dynamic `catalog.length`)
  - **ONE calm, concise subtitle** (dynamic from `catalog.json` using exact `labelOf` logic):
    `兼容 OpenAI Chat / Responses 与 Anthropic Messages，覆盖 35 款对话与 10 款按次生图。Claude Sonnet 5.5 与 Opus 5.5 固定约 4.2 折，GPT-6.2 Sol 阶梯 1.5–3 折。`
  - **Clean CTA pair**: Solid warm tangerine pill-soft CTA `获取 API Key →` (`border-radius: 999px` or `8px`) + **borderless ghost text link** `查看 45 款价目表 →` (eliminating the second heavy rectangular box!).
- **Right (46%)**:
  - **`hero-prism.webp` floating freely in obsidian space** — ZERO white border, ZERO corner ticks, ZERO 3 boxed pins! Smooth dark edge vignette melts the prism seamlessly into `#07080a`, with subtle gentle ambient float (`translateY(-4px)` 7s ease-in-out, disabled on `prefers-reduced-motion`).
- **Quiet Ecosystem Strip (bottom of Hero)**:
  - Open hairline bar (top/bottom `1px solid var(--line)`), clean single row with `Anthropic · OpenAI · Google · DeepSeek` (official SVG marks) on left and the 6 real clickable clients (`Cursor (Grok Build)` · `Claude Code` · `Codex CLI` · `Cline` · `Cherry Studio` · `Open WebUI`, each linking directly to its own `/setup/<client>/<model>/`) on right — **NO boxed sub-headings or clutter**.

### Act 2 — Sleek Floating Replicate Workbench (`#setup`)
- Clean minimal section header: `生成客户端配置` on left + quiet `全部 34 组配置 →` on right (ZERO `QUICKSTART / CONFIG & CURL` kicker!).
- `QuickstartBuilder.astro` keeps **100% of all required IDs, attributes, copy script, `<pre>` order, security invariants, and 3-protocol SSE preview untouched** — ONLY visually refined in `global.css`:
  - Elevated sleek obsidian glass shell (`background: #0c0e12`, `border-radius: 12px`, `border: 1px solid rgba(255,255,255,0.09)`, subtle top sky-light `inset 0 1px 0 rgba(255,255,255,0.08)`).
  - Clean minimal controls bar (softer dark inputs `background: rgba(255,255,255,0.03)`, subtle borders `var(--control-border)`), quiet copy strip, smooth GPU tab-glide rail (`配置文件 | Bash | PowerShell | curl | curl.exe`).
  - Left `<CodeBlock>` + Right `wire-preview` separated by a single hairline vertical divider.

### Act 3 — Open Hairline Flagship Models & Calm Image Pricing Strip (`#models`)
- Clean minimal section header: `主力模型公开价` on left + quiet `全部 45 款价目与月费估算 →` on right (ZERO `MODEL DIRECTORY` kicker!).
- **4-Column Borderless Hairline Grid (NO heavy card boxes!)**:
  - 4 columns separated by subtle vertical hairlines (or top `1px` rule + clean generous padding, hover-only soft `rgba(255,255,255,0.025)` wash — ZERO heavy individual dark boxes, ZERO square icon sockets!).
  - Each column shows cleanly: Vendor SVG + model ID (`claude-sonnet-5-5`, `claude-opus-5-5`, `gpt-6.3-astra`, `deepseek-v4.1-flash`) + subtle pill discount tag + crisp 3-row tabular prices (`输入` / `输出` / `缓存`) + quiet footer (`控制台参考 149.4 t/s` + `接入 →` whole-column click area).
- **Calm, Unified Per-Call Image Strip directly beneath (NO diagonal stripes, NO checkerboard, NO extra dark box!)**:
  - Separated by a single `1px solid var(--line)` top hairline, clean 3-column horizontal editorial row:
    - Left: `10 款按次生图模型` + `单次明码计费，不折算词元`
    - Middle: `JPG` · `Ⓥ 0.06–0.08 / 次` · `每 Ⓥ1 约 12–16 张` · `gemini-nano-banana-2.1-jpg 等 5 款`
    - Right: `PNG` · `Ⓥ 0.1–0.12 / 次` · `每 Ⓥ1 约 8–10 张` · `gemini-nano-banana-2.1 等 5 款`
  - 100% dynamic from `category === 'image' && billing === 'per_call'`, zero visual clash!

### Act 4 — Floating Manifesto + Unified Hardware & Team Consultation Finale (`#inquiry`)
**SOLVES THE FRAGMENTED BOTTOM HALF COMPLETELY!**
- **4A — Open Floating Manifesto (NO grey box!)**:
  - Generous open breathing space (`padding-block: clamp(72px, 8vw, 120px)`) over whisper-quiet `topo-lines.svg` (`opacity: 0.11`), ZERO background box, ZERO border box!
  - Large, serene 2-line editorial statement (`clamp(1.85rem, 3.2vw, 2.75rem)`):
    `把 3 条协议适配、45 款模型公开计价与客户端排错留在网关层。`
    `<strong>代码只对接一次，模型按需切换。</strong>`
- **4B — ONE Unified Closing Act: Borderless Hardware Node + Minimal Team Inquiry (`#inquiry`)**:
  - **Merges the old separate Hardware section AND the separate Inquiry section into ONE cohesive 2-column closing stage!**
  - **Left column (46%)**:
    - **Borderless `hardware-node.webp`** emerging smoothly from the obsidian canvas via pure CSS edge vignette (ZERO white frame, ZERO corner ticks, ZERO bottom caption bar!).
    - Directly below the hardware visual: `团队配额与私有化网关` + 3 calm, minimal dot/dash lines (NO `[01][02][03]` square boxes!) + quiet links `了解企业与私有部署方案 →` (`/enterprise/`) and `开发者返佣合作 →` (`/aff/`).
  - **Right column (54%)**:
    - Clean, integrated `InquiryForm` (`variant="compact"` or unified styling inside `#inquiry` with `showVisual={false}` and `hideHeading={true}` option so there's ZERO duplicate title/description next to the hardware stage!).
    - Inputs styled sleekly with calm dark fills & subtle bottom/hairline borders, clean single CTA `提交咨询` + quiet `自助注册 ↗` link.

---

## 3. Unified Footer (`BaseLayout.astro`)
- **De-Boxed Capy Portrait**: Replace the harsh grey-bordered square box around `capy-editorial.webp` with a **soft circular obsidian medallion** (`border-radius: 999px; border: 1px solid rgba(255,138,36,0.22); box-shadow: inset 0 0 18px 6px rgba(7,8,10,0.65)`) that feels warm, refined, and unified with `capy.top`! (On `/aff/`, `footerUseMark={true}` keeps `capy-mark.svg` cleanly so there is still zero same-page image duplication.)
- **Consistent Surface**: Subtle `1px solid var(--line)` top rule on the same obsidian canvas (NOT a clashing grey slab), clean copyable `https://api.capy.top/v1` pill, and crisp 3 link columns.

---

## 4. Unified De-Boxed Elevation Across All 6 Secondary Pages
1. **`/pricing/` (`pricing.astro`)**:
   - Remove ALL-CAPS kickers (`MODELS / PRICING`, `COST CALCULATOR`).
   - Replace the heavy bordered 4-KPI box with an **open hairline 4-column metric bar** (top/bottom `1px` rules, large crisp tabular figures, zero dark rectangle box).
   - Keep OpenRouter sticky sidebar + catalog + `CostCalculator` clean and unified.
2. **`/setup/` (`setup/index.astro`)**:
   - Remove ALL-CAPS kickers (`SETUP MATRIX / 3 PROTOCOLS`, `RUNBOOKS`, `TELEMETRY`).
   - Replace the heavy boxed top-right steps card with a clean open hairline numbered strip.
   - Replace 6 heavy dark client boxes with **open hairline 2-column editorial sections** (subtle top rule + hover wash, clean pill model links) + clean bottom ops links.
3. **`/enterprise/` (`enterprise.astro`)**:
   - Remove ALL-CAPS kickers (`ENTERPRISE / PRIVATE GATEWAY`, `01 / PRICING`..`04 / ENGINEERING`, `DELIVERY SCOPE`).
   - **Borderless glowing `hardware-node.webp`** emerging smoothly from obsidian (ZERO white frame, ZERO corner ticks, ZERO bottom caption bar!).
   - Replace 4 heavy boxes with an **open hairline 4-column editorial strip** + clean hairline 3-tier delivery table + unified `#inquiry`.
4. **`/aff/` (`aff.astro`)**:
   - Remove ALL-CAPS kickers (`DEVELOPER PARTNERS`, `01 / ELIGIBILITY`..`04 / CREDITS`, `PARTNER ONBOARDING`).
   - **Borderless `capy-editorial.webp`** emerging smoothly into obsidian + subtle golden contour waves (ZERO white frame, ZERO corner ticks!).
   - Replace 4 heavy boxes & 3 boxed steps with **open hairline 4-column rules + clean open 3-step horizontal flow** + unified `#inquiry`.
5. **`/fix/` (`fix/index.astro`)**:
   - Remove ALL-CAPS kickers (`OPERATIONS / RUNBOOKS`, `RUNBOOK / 01..04`, `SETUP`, `TELEMETRY`).
   - Open hairline category index & calm scannable runbook rows (keep clear color-coded `IncidentTag` pills!).
6. **`/status/` (`status.astro`)**:
   - Remove ALL-CAPS kickers (`INFRASTRUCTURE / TELEMETRY`, `METHODOLOGY`).
   - Keep honest 4-state `StatusBadge` (`○ 尚未执行探针采样` hollow-grey pill), open hairline 4-KPI strip, clean telemetry table, and open hairline methodology section (NO heavy grey box around methodology!).

---

## 5. Hard Engineering Gates (100% Preserved — Zero Regressions)
- `npm run check` passes 100% untouched (36/36 unit tests, 0 TS/Astro errors, 49 canonical URLs + 404, 5/5 `dist-smoke`, secret scan clean).
- `QuickstartBuilder.astro` & `CodeBlock.astro` DOM contracts, `<pre>` order, 3-protocol SSE `\n\n`, and security regex untouched.
- `CostCalculator.astro` live_synced & `comparableFixed` logic untouched.
- **Zero `mask-image` / `-webkit-mask-image`** in `src/styles/global.css`.
- **Zero `loading="lazy"`** on `hero-prism.webp`, `hardware-node.webp`, `capy-editorial.webp`.
- All 3 CSS `url(...)` paths keep `/token/` prefix (`inter-400-7.woff2`, `jetbrainsmono-400-6.woff2`, `topo-lines.svg`).
- 49/49 static page reachability from `/` preserved, zero `?`/`#` on cross-page links, zero same-page image duplication, zero `390px`/`768px`/`1440px` horizontal overflow, WCAG AA contrast preserved in both dark and light themes.
