# Capy Token V6.3 — 私有化硬件实物图展陈规格（恢复 `hardware-node.webp`）

## 1. 背景与目标

用户明确指出当前 `/token/` 底部与 `/token/enterprise/` 首屏使用的 `GatewayTopology.astro` 拓扑示意图不符合预期：
> 「这个位置我就是要上一版的实物图 只是优化一下图片展示形式」

本轮目标：
1. **恢复真实哑光黑 CNC 私有化硬件实物图**（`public/brand/hardware-node.webp`，自然尺寸 `960 × 720`，精确 `4:3` 比例）至以下两个位置：
   - 首页底部转化幕：`src/pages/index.astro`（`.closing-stage > .closing-copy`）
   - 企业页首屏右侧：`src/pages/enterprise.astro`（`.commercial.backdrop`）
2. **彻底删除未再使用的拓扑组件及其样式**：
   - 删除 `src/components/GatewayTopology.astro`
   - 清理 `src/styles/global.css` 中全部 `.gateway-diagram`、`.gateway-hero`、`.gw-*` 规则及响应式覆盖
3. **升级实物图展陈形式（Architectural Obsidian Studio Frame）**：
   - 抛弃早期版本中“模糊椭圆裁切”或“生硬裸贴圆角图”或“锯齿多边形 `clip-path`”的问题。
   - 采用**极简工业建筑暗盒画框（`figure.hardware-showcase`）**：
     - 精确锁定 `aspect-ratio: 4 / 3`（与 `960 × 720` 原图 1:1 契合，绝不裁切机身轮廓或底部暖琥珀灯带）。
     - 暗盒表面 `#090a0d` + `1px` 极细边框 + 顶部 `1px` 玻璃折射高光（`inset 0 1px 0`）+ 深邃地面投影。
     - 叠层光学暗角与底部微弱琥珀反光（`figure.hardware-showcase::after`，`pointer-events: none`），将石材边缘柔和收拢至暗盒边界，并与机身暖橙灯带自然呼应；**严格禁止 CSS `mask-image`**。
     - **浅色主题（`[data-theme='light']`）**：保持深邃黑曜石画框材质（`#0b0c10` + 细边框 + 干净层次阴影），让黑色阳极氧化铝机身在浅白纸面上呈现画廊级立体雕塑感，不发灰、不脏边。
     - **桌面微动效**：仅在 `@media (hover: hover) and (prefers-reduced-motion: no-preference)` 下，悬停时图片轻微推进 `scale(1.018)`（`520ms var(--ease-out)`），边框微亮。
4. **100% 保留工作区已有性能优化与文案打磨**（绝不回退！）：
   - 保留 `astro.config.mjs`（`inlineStylesheets: 'always'`）
   - 保留 `public/_headers`、`public/_routes.json`
   - 保留压缩后的 Retina 品牌字标 `public/brand/capy-wordmark-dark.png`、`public/brand/capy-wordmark-light.png` 与 `src/components/Wordmark.astro`
   - 保留 `src/layouts/BaseLayout.astro`、`src/components/QuickstartBuilder.astro`、`src/pages/status.astro`、`src/worker/token-router.ts`
   - 保留首页与企业页当前的中文打磨文案（只替换 `<GatewayTopology />` 为 `<figure class="hardware-showcase">`，不改标题、段落、链接、询盘表单和动态计价逻辑）。

---

## 2. 精确变更清单

### 2.1 `src/pages/index.astro`
- 移除 `import GatewayTopology from '../components/GatewayTopology.astro'`
- 在 `<section class="section-block closing-stage" id="inquiry" aria-labelledby="closing-heading">` 内的 `.closing-copy` 中，将 `<GatewayTopology variant="compact" />` 替换为：
```astro
      <figure class="hardware-showcase hardware-showcase-compact">
        <img
          src={withBase('/brand/hardware-node.webp')}
          alt="卡皮词元私有化网关硬件设备"
          width="960"
          height="720"
          loading="lazy"
          decoding="async"
        />
      </figure>
```
- **性能守则**：首页底部位于首屏下方，使用 `loading="lazy" decoding="async"`，确保不阻塞首屏 LCP；严禁在 `BaseLayout.astro` preload 该图。

### 2.2 `src/pages/enterprise.astro`
- 移除 `import GatewayTopology from '../components/GatewayTopology.astro'`
- 在 `<section class="commercial backdrop">` 中，将 `<GatewayTopology variant="hero" />` 替换为：
```astro
    <figure class="hardware-showcase hardware-showcase-hero">
      <img
        src={withBase('/brand/hardware-node.webp')}
        alt="卡皮词元私有化网关硬件设备"
        width="960"
        height="720"
        fetchpriority="high"
        decoding="async"
      />
    </figure>
```
- **性能守则**：企业页该图位于首屏核心视觉区，不加 `loading="lazy"`，显式声明 `fetchpriority="high" decoding="async"` 与固有尺寸 `width="960" height="720"`（零 CLS）。

### 2.3 删除 `src/components/GatewayTopology.astro`
- 确认仓库中无其他文件引用 `GatewayTopology` 后删除该文件。

### 2.4 `src/styles/global.css`
- 删除所有 `.gateway-diagram`、`.gateway-hero`、`.gw-stage`、`.gw-row`、`.gw-sources`、`.gw-targets`、`.gw-pill`、`.gw-node`、`.gw-wires`、`.gw-line`、`.gw-line-active`、`.gw-core`、`.gw-core-head`、`.gw-dot`、`.gw-core-title`、`.gw-core-tag`、`.gw-core-slit`、`.gw-core-specs` 及对应的 `[data-theme='light']`、`.closing-copy .gateway-diagram`、`@media (max-width: 960px)` 规则。
- 新增极简画框样式（无 `mask-image`，无裸外部字体，无未前缀资源路径）：
```css
.hardware-showcase {
  position: relative;
  isolation: isolate;
  width: 100%;
  aspect-ratio: 4 / 3;
  margin: 0;
  border-radius: 18px;
  overflow: hidden;
  background: #090a0d;
  border: 1px solid rgba(255, 255, 255, 0.09);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    0 24px 56px -28px rgba(0, 0, 0, 0.85);
}
.hardware-showcase img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 48%;
  transition: transform 520ms var(--ease-out);
}
.hardware-showcase::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.1),
    inset 0 0 38px 8px rgba(7, 8, 10, 0.56),
    inset 0 -18px 28px -12px rgba(255, 138, 36, 0.14);
}
.hardware-showcase-compact {
  max-width: 440px;
  margin: 0 0 28px;
}
.hardware-showcase-hero {
  max-width: 520px;
  justify-self: end;
}
[data-theme='light'] .hardware-showcase {
  background: #0b0c10;
  border-color: rgba(18, 20, 23, 0.14);
  box-shadow:
    0 22px 48px -24px rgba(18, 20, 23, 0.34),
    0 4px 12px -4px rgba(18, 20, 23, 0.12);
}
[data-theme='light'] .hardware-showcase::after {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    inset 0 0 32px 6px rgba(7, 8, 10, 0.44),
    inset 0 -16px 24px -12px rgba(255, 138, 36, 0.12);
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .hardware-showcase {
    transition: border-color var(--dur-base) var(--ease-out);
  }
  .hardware-showcase:hover {
    border-color: rgba(255, 138, 36, 0.28);
  }
  [data-theme='light'] .hardware-showcase:hover {
    border-color: rgba(173, 72, 0, 0.42);
  }
  .hardware-showcase:hover img {
    transform: scale(1.018);
  }
}
```
- 在既有 `@media (max-width: 820px)` 区块（原 `global.css` 2421–2467 行）中替代原 `.closing-copy .gateway-diagram, .gateway-hero`：
```css
  .hardware-showcase-compact,
  .hardware-showcase-hero {
    max-width: 100%;
    justify-self: stretch;
  }
  .hardware-showcase-compact {
    margin-bottom: 22px;
  }
```
- 在 `@media (max-width: 620px)` 中将 `.hardware-showcase` 圆角收敛至 `14px`。
- **附带清理（Stage 2 P1）**：若 `src/worker/token-router.ts` 将机器可读发现文件（`pricing.json`、`llms.txt`、`llms-full.txt`、`SKILL.md`、`agent.json`）归入了 7 天长缓存，则保持静态图片/字体 7 天，而将上述动态发现文件改为短缓存（`max-age=300`），避免小时级价格更新后 Agent 读到旧价。

---

## 3. 强制门禁与验收标准

1. `npm.cmd run check` 必须全绿（退出码 0）：
   - `validate-data`
   - 41/41 单元测试
   - `check-secrets`
   - `generate-agent-files --verify`
   - `tsc && astro check`（0 错误、0 警告）
   - `build`（含 `build-worker.ts`）
   - `verify-dist`（49 规范页 + 404，纯路径站内链接，原版 CodeBlock 复制脚本校验通过）
   - `dist-smoke`（5/5）
2. 静态与产物校验：
   - 源码与产物零 `GatewayTopology` / `gateway-diagram` / `gw-core` 残留
   - 源码与产物零 `mask-image`
   - 首页 `/token/` 与企业页 `/token/enterprise/` 均正确渲染 `/token/brand/hardware-node.webp`（`naturalWidth === 960`, `naturalHeight === 720`），且首页该图带 `loading="lazy"`、企业页带 `fetchpriority="high"` 无 `loading="lazy"`
   - 50 个 HTML 标题层级零跳级，49 个规范页首页静态可达
3. Playwright + Edge 实机多端验证：
   - `1440×900` 与 `390×844` × 深色 / 浅色主题，覆盖 `/token/` 底部实物图与 `/token/enterprise/` 首屏实物图
   - 零横向溢出（`scrollWidth <= innerWidth`），实拍截图确认实物图清晰完整、暗盒画框在深浅色下均高级克制
4. `src/worker/token-router.ts` 是否与现网一致：保持当前改动一并纳入本次 commit（仅 Pages 重新部署 `dist`；若 `token-router.ts` 相对线上无变更则无需重复发布 Worker，否则一并确认）。
