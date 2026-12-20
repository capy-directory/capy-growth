# `https://capy.top/token/` 全站 49 页一线 MaaS 像素级重塑设计定稿（V2）

> 架构与视觉定稿：Gemini Neon (High)（基于对 Together AI / Replicate / fal.ai / Baseten / OpenRouter 模型目录 5 个真实线上官网的逐页截图与 DOM/CSS 拆解）
> 目标仓库：`D:\开发项目\capy-growth`（Astro 5, `base: '/token'`）

---

## 1. 5 家一线官网实测视觉拆解与吸收清单

1. **Together AI (`together.ai`) — 首屏视觉与构图**
   - 双层对比主标题：第 1 行纯白高对比，第 2 行柔和灰银 + 品牌色强调词；紧接 1 行精炼说明与 2 个锐利矩形 CTA（`获取 API Key` + `联系销售`）。
   - 右侧雕塑感半透明 3D 几何玻璃折射主视觉（`/token/brand/hero-prism.webp`，纯 `#08090a` 暗场融合），配 3 条极细 1px 标注引线（全部从 `catalog.json` 动态取值），彻底替代堆砌小盒子。
2. **Replicate (`replicate.com`) — 代码与生成结果无缝双拼**
   - 零缝隙左右双栏（1px 外框，左 52% 代码 / 右 48% 结果）：
   - 左侧下划线 Tab（`Node.js` / `Python` / `HTTP / curl` / `Claude Code` / `Codex CLI` / `生图 Image API`）+ **构建期静态彩色语法高亮**（关键字、字符串暖色底高亮、函数、注释，零运行时 `innerHTML`）。
   - 右侧紧贴展示对应结果：切至 `生图 Image API` 时右侧整块展示全出血艺术画幅 + 底部浮层标签（诚实标注静态展示素材）；切至对话/CLI 时右侧展示带语法高亮的静态 SSE / JSON / 终端样例（SSE 末尾含规范终止空行）。
3. **OpenRouter (`openrouter.ai/models`) — 左侧筛选栏 + 右侧列表/表格双视图模型广场**
   - 桌面端 `236px` 左侧吸顶筛选栏（模态、价格档位、厂商带计数、计费方式与特惠筛选），**多维独立组合互不覆盖**。
   - 右侧顶栏集成搜索框 + 按计费单位隔离的排序下拉 + **`List 列表 / Table 表格` 双视图切换**。
   - **List 视图（默认）**：每行一款模型的 OpenRouter 高密度条目（厂商微标 + 模型 ID + 模态箭头 `T → T` / `T → 🖼` + 一键复制 + 右侧大号 `t/s` 与折扣徽章 + 底行 `by 厂商 · 输入/输出/缓存原精度价 · 去接入 →`）。
4. **fal.ai (`fal.ai`) — 多模态生图视觉主体陈列**
   - 非对称杂志级大画幅展示网格（左侧 1 张大画幅主图 + 右侧 2 张堆叠 4:3 精选画幅），底部毛玻璃浮层展示模型 ID、分组与真实单次价（诚实标注静态风格展示素材），下方完整列出 10 款在售按次生图模型一键复制条。
5. **Baseten (`baseten.co`) — 顶栏产品线全览 + 全站 49 页统一建筑级 Swiss Grid**
   - 修复透明顶栏导致标题穿透叠字 Bug：`.site-nav` 始终带高质感半透明磨砂底与 1px 底边线；导航完整呈现 `概览` / `模型目录` / `客户端接入` / `故障排查` / `运行状态` / `企业方案`。
   - 锐利工程圆角（`6px`–`10px`）、极细 `1px` 分隔线、强字号级差，覆盖全站全部子页（`pricing`、`setup`、`setup/[client]/[model]` 34 页、`fix`、`fix/[slug]` 8 页、`status`、`enterprise`、`aff`、`404`）。

---

## 2. 不可违背的红线与门禁契约

- **数据源 100% 真实**：所有价格、折扣、吞吐、模型数动态读取自 `data/catalog.json` 与 `data/models.json`，保留原始小数精度（如 `0.08855`、`0.04875`），零硬编码折扣百分比，零虚假延迟/假客户 Logo。
- **诚实静态标注**：API 工作台右侧与生图画廊明确标注「静态格式样例 / 风格展示素材（非在线实时生成）」。
- **`QuickstartBuilder` 安全与冒烟测试契约**：
  - 保持 `#client` / `#model` / `#auth` / `#key`（`password`, `autocomplete="off"`）、零 `<form>`、零 `localStorage`、零网络请求；
  - `ApiShowcase` 与首页上方所有代码区块**禁用 `<pre>`**（改用 `<div class="code-canvas"><code>...</code></div>`），保证 `tests/dist-smoke.test.ts` 的 `get('pre')` 仍精确命中 `QuickstartBuilder`！
- **`CostCalculator` 冒烟测试契约**：保持 `#plan`、`#in`、`#out`、`#estimate`、`#method`、`#official`、`#difference`、`#basis`、`#simulate`、`#factor`、`#multiple` 全部 ID 与计算行为不变（新增快捷用量预设按钮仅填充 `#in`/`#out` 并派发 `input` 事件）。
- **`InquiryForm` KV 询盘契约**：保持 `[data-inquiry-root]`、`POST /token/api/inquiry` 与全部 7 个字段 ID。
- **构建与缓存契约**：
  - 零 Google Fonts / 海外 CDN，全部字体/图片/脚本走 `/token/` 本地路径；
  - 零非法内联 `<script>`（交互全部写入 `src/lib/shell-client.ts` 由 `scripts/build-worker.ts` 自动打 10 位 SHA-256 指纹）；
  - 全量 `npm.cmd run check`（36/36 单测 + `verify-dist` 49 规范页 + 5/5 `dist-smoke` + 密钥扫描）全绿。
