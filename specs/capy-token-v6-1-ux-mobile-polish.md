# Capy Token V6.1 — Jump-Indicator Restraint, Luxury UX & Mobile Polish Spec

## 1. Ruthless Arrow & Jump-Indicator Restraint
- **Keep explicit `→` ONLY on**:
  - Primary Hero CTA (`免费获取 API Key →`) on `/`, and primary action CTAs on `/enterprise/` / `/aff/` where an action genuinely advances a funnel.
- **Keep explicit `↗` ONLY on** genuine external-domain links (`主站 ↗`, `控制台登录 ↗`, `GitHub 开源 ↗`, `自助注册 ↗`, `官方文档 ↗`, `控制台接入 ↗`).
- **REMOVE arrows (`→` / `↓`) from**:
  - Top navbar primary button (`获取 API Key` — clean, zero arrow!).
  - ALL 34 model chips on `/setup/` (just crisp `Claude Sonnet 5.5`, `GPT-6.3 Astra`, etc. — clean subtle border & hover luminance signals clickability without 34 orange arrows!).
  - ALL 45 rows on `/pricing/` (`接入` cleanly for internal setup links; keep subtle `控制台 ↗` only for external console links).
  - Repeated flagship cards & image card on `/` (cards are already whole-card clickable: replace `30 秒接入 →` × 4 and `查看生图价目 →` with calm `查看配置` / `全部生图`, optionally showing a whisper-quiet subtle hover color shift instead of 5 persistent arrows!).
  - Section-level header links & secondary links (`查看全部 45 款价格`, `全部 34 组客户端指南`, `浏览全部 45 款与月费估算`, `月费估算器`, `了解企业方案`, `开发者返佣合作`, `查看 Cline 完整接入步骤`, `/setup/` bottom `故障排查手册（8 篇）` / `吞吐参考与探针快照`, `/fix/` category jump bar & incident rows — keep clean scannable hover highlight instead of arrow walls!).

## 2. Luxury Elevation & Everyday UX Usability
- **`/` Keyboard Shortcut on `/pricing/`**:
  - Add clean progressive enhancement in `src/lib/shell-client.ts`: pressing `/` when not inside an input/textarea/select/contentEditable (and not composing IME) focuses `[data-catalog-search]` cleanly! Display a subtle desktop-only `<kbd class="search-kbd" aria-hidden="true">/</kbd>` inside `.search` (hidden on touch/mobile `<= 760px`).
- **Refined Surface Luminance & Polish**:
  - Soft specular top highlight gradient (`linear-gradient(180deg, rgba(255,255,255,0.032) 0%, transparent 44%)`) on `.builder` and `.spotlight` cards (dark mode) and clean soft shadow elevation in light mode.
  - Smoother hover transitions (`180ms cubic-bezier(0.16, 1, 0.3, 1)`), cleaner copy button feedback (`data-copy-state="copied"` green confirmation without layout shift).
  - Calm workbench header & controls spacing so first-time visitors immediately see: choose client + model → copy config or terminal command → inspect response format.

## 3. Mobile (`390px` / `<= 760px`) Precision Polish
- **Fix `.spotlights` (Sonnet 5.5 + Opus 5.5) squished 2-column mobile bug**:
  - Force `.spotlights { grid-template-columns: 1fr; }` at `@media (max-width: 760px)` (or `820px`) so each flagship card gets full single-column width with zero squished 3-line wrapping!
- **Fix `.protocol-tabs` 2-row wrap bug on `/setup/`**:
  - Force `.protocol-tabs { flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; }` on mobile so all 4 protocol tabs sit on ONE clean swipeable rail with the orange active underline aligned cleanly!
- **Mobile Workbench & Footer Polish**:
  - Comfortable `>= 44px` tap targets on mobile buttons/tabs/selects/copy controls.
  - Clean mobile footer grid (`repeat(2, minmax(0, 1fr))` or generous column widths) and shorten `llms.txt · Agent 索引` → `llms.txt 索引` so it NEVER breaks into an ugly 1-char orphan `引`!
  - Zero horizontal overflow at `390px`, `768px`, `1440px` in both dark & light themes.

## 4. Hard Engineering Gates
- `npm.cmd run check` 100% green (41/41 unit tests, 0 TS/Astro errors, 49 canonical URLs + 404, 5/5 `dist-smoke`, secret scan clean).
- Zero `mask-image`, 49/49 static reachability, 50/50 zero heading skips, all 3 inquiry forms intact, `QuickstartBuilder` & `CostCalculator` security & pricing logic untouched.
