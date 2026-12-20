# Capy Token V6.2 — 呼吸感、首屏减负与高级留白打磨规格（Stage 2 评审定稿）

## 背景（来自真机 iPhone 实拍反馈）
用户手机实拍显示当前 `/token/` 首屏「密密麻麻、呼吸感不够」：
1. 顶栏 `获取 API Key` 与首屏 `免费获取 API Key →` 两个大面积实心橙色按钮同屏互相抢焦。
2. 首屏副标题折成 4 行居中文字，且与下方生态条、配置台重复列出 6 个客户端名称。
3. 厂商条 + 6 个客户端链接在手机端堆成 3 行密集文字墙，挤占首屏呼吸空间。
4. 首屏到「30 秒生成你的接入配置」间距偏紧，移动端节标题与右侧链接贴近碰撞，卡片与列表行内留白仍偏紧。

## 定稿改动范围（仅涉及 `src/pages/index.astro` 与 `src/styles/global.css`）

### 1. 顶栏 CTA 视觉退让（消除双橙色按钮抢焦，且严格保持 44px 移动端触控热区）
- **桌面端（>760px）**：`.button-nav` 收敛为优雅胶囊轮廓（`border-radius: 999px; min-height: 36px; padding: 0 16px;`），与首屏主按钮统一设计语言。
- **移动端（≤760px）**：
  - 规则必须置于 `global.css` 末尾（`2827` 行 `.button:hover` / `[data-theme='light'] .button` 之后），明确覆盖：
    - `.site-nav .button-nav` 与 `[data-theme='light'] .site-nav .button-nav`：实际点击区域维持 `min-height: 44px`（满足 V6.1 ≥44px 触控规范），外盒透明无背景无边框无阴影（`position: relative; background: transparent; border: 0; box-shadow: none; color: var(--ink); padding: 0 14px; font-weight: 540; border-radius: 999px;`），通过 `::before` 伪元素绘制 `height: 36px` 的垂直居中描边轻胶囊（`inset: 4px 0; border-radius: 999px; border: 1px solid var(--control-border); pointer-events: none;`）。
    - `.site-nav .button-nav:hover` / `[data-theme='light'] .site-nav .button-nav:hover`：保持透明外盒、仅改变 `::before` 的 `background: var(--raised); border-color: var(--ink);`（无橙色背景与橙色阴影，无 `transform` 位移冲突）。
    - `.site-nav .button-nav:focus-visible`：清晰可见焦点轮廓。
    - 保留 `≤380px` 窄屏紧凑字号与左右 padding（如 `padding-inline: 10px; font-size: 12px;`），避免顶栏挤压溢出。
- 首屏唯一实心橙色焦点留给 `免费获取 API Key →`。

### 2. 首屏减负：1 句精炼副标题 + 删掉重复的 6 客户端文字墙
- **`src/pages/index.astro`**：
  - 副标题精简为一句高信噪比动态定价句（保留 100% 动态 `claudeOffer` 与 `gptSol.offer`，不重复列 4 个客户端名）：
    ```astro
    <p>兼容 OpenAI 与 Anthropic 协议，{claudeOffer}，GPT-6.2 Sol {gptSol.offer}。</p>
    ```
  - 移除 `.ecosystem` 内的 `.client-wall`（保留 `pairs`，仅移除首页不再使用的 `clients` 导入，确保 `tsc` / `astro check` 零警告）。
  - 清理 `src/styles/global.css` 全部残留 `.client-wall` 选择器（原第 676、689、700、705、2034、2601 行及相关规则）。
  - `.ecosystem` 仅保留 4 家单色厂商标识（`Anthropic · OpenAI · Google · DeepSeek`），轻盈排布（`opacity: 0.76`，允许极窄屏自然换行，禁止强制 `nowrap` 导致溢出）。

### 3. 全站垂直留白与排版呼吸感提升（并同步修正旧断点覆盖）
- **根变量与安全边距**：
  - 桌面 `--space: clamp(96px, 10vw, 148px)`；
  - 同步调大 `≤820px` 断点中的旧 `--space: 58px` → `--space: 76px`，并在 `≤620px` 设置 `--gutter: 22px; --space: 80px;`。
- **首屏 Hero 留白**：
  - 桌面 `.token-hero`: `padding-block: clamp(88px, 9vw, 136px) clamp(34px, 3.8vw, 48px);`
  - 手机 `≤620px` `.token-hero`: `padding-block: 68px 30px;`
  - 手机 `≤620px` `.token-hero .hero-copy h1`: `font-size: clamp(1.75rem, 7.6vw, 2.55rem); line-height: 1.2; letter-spacing: -0.03em;`（360–420px 全宽度严格两行，无孤字折行）
  - `.token-hero .hero-copy p`: `margin-top: 24px; color: var(--muted); max-width: 40em; margin-inline: auto;`；在 `≤620px` 及 `≤520px`（同步替换原第 2719 行 `14px`）统一设为 `max-width: 24em; font-size: 15px; line-height: 1.85;`。
  - `.token-hero .hero-actions`: 桌面 `margin-top: 34px;`；同步替换 `≤520px` 原第 2723 行 `margin-top: 16px` → `margin-top: 30px; gap: 14px 22px;`，保持 `.token-hero .hero-actions a` `font-size: 14px` 且 `.token-hero .hero-actions .button` `min-height: 48px; padding-inline: 24px;`（允许 360px 极窄屏自然换行不溢出）。
  - `.ecosystem`: `margin-block: 6px clamp(60px, 6.8vw, 92px);`（`≤620px` `margin-block: 10px 60px;`）。
- **节标题与工作台呼吸感（修正 `#setup .sectionhead` 优先级）**：
  - `≤620px` 同步覆盖 `.sectionhead, #setup .sectionhead`：`flex-direction: column; align-items: flex-start; gap: 10px; margin-bottom: 24px;`（`pricing.astro` 使用 `.compact-head.pricing-head`，不受误伤）。
  - `.builder-inputs`: 桌面 `padding: 28px 28px 0; gap: 20px;`；同步更新 `≤820px` / `≤620px` 旧工作台 padding 为 `padding: 24px 20px 0; gap: 18px;`；`.builder-actions`: 桌面 `padding: 18px 28px 20px;`，移动端 `padding: 16px 20px 18px;`。
- **卡片与列表呼吸感（修正 `.client-row .links` 选择器及 `≤520px` 旧规则）**：
  - `.flagships`: `gap: 20px;`；`.flagships article`: `padding: clamp(24px, 2.4vw, 32px);`；`.flagships .spotlight`: `padding: clamp(28px, 2.8vw, 38px);`；`.flagships dl`: `margin-block: 24px;`；`.flagships dl > div`: `padding-block: 9px;`；`.flagship-foot`: `padding-top: 18px;`。
  - `.pillars`: `padding-block: 44px;`。
  - `/pricing/` 列表行 `[data-layout='list'] tr`（含同步替换 `≤520px` 旧 `16px`）：`padding-block: 20px;`。
  - `/setup/` `.client-row`（含同步替换 `≤520px` 旧 `16px`）：桌面 `padding-block: 26px;`，移动端 `padding-block: 22px;`；`.client-row .links`：`gap: 10px; margin-top: 16px;`。

## 严守不可破坏红线与验收矩阵
- 不触碰 `QuickstartBuilder` 复制/密钥内存安全逻辑、`CodeBlock` 脚本指纹、`CostCalculator` 与 `displayPricing` 计价、`InquiryForm` 契约、49/49 规范页静态可达性、零 `mask-image`。
- 全量验收命令：`npm.cmd run check` 全绿 + Playwright 双主题（dark/light）覆盖 `360 / 380 / 381 / 390 / 420 / 768 / 1440px` 零横向溢出、顶栏 CTA 44px 热区与 36px 描边轮廓对比度实测，并保存 `390×844` 与 `1440×900` 实拍图供主控验收。
