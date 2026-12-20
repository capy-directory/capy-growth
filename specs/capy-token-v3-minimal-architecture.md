# `https://capy.top/token/` V3 大刀阔斧极简重塑规格（大胆 · 规整 · 高级 · 零拼凑）

> 架构与视觉定稿：Gemini Neon (High)
> 核心原则：**做减法、立秩序、强留白、融视觉于版面**。彻底终结 5,400px 拼凑堆砌感，把首页压缩为 **4 个呼吸感极强的建筑级大区块（总高 ≤ 2,600px）**，同时完整保留 49 个规范页与全部增长/安全/测试门禁。

---

## 1. 必须彻底删减与清理的杂乱元素（首页 `src/pages/index.astro`）

1. **删除首页独立的 3 图画廊区（`<ImageShowcase />`）与 10 行生图长列表**：不再在首页堆放建筑/黑盒/插画照片卡；生图模型作为统一目录的一部分，在首页 5 行精选条里展示 1 款代表按次生图模型（`gemini-nano-banana-2.1-jpg`），完整 10 款生图与 35 款对话统一归入 `/token/pricing/` 的 OpenRouter 完整模型广场。
2. **把重型 2 栏 OpenRouter 筛选侧边栏（`<ModelCatalog />`）专注留给 `/token/pricing/`**：首页绝不再塞 1,800px 高的筛选控制台，改为极度克制的 **5 行建筑级细线精选价目带**（从 `catalog.json` 动态渲染 `claude-sonnet-5-5`、`claude-opus-5-5`、`gpt-6.3-astra`、`deepseek-v4.1-flash`、`gemini-nano-banana-2.1-jpg`），右上与底部给出清晰的 `查看全部 45 款模型与筛选目录 → /token/pricing/`。
3. **删除首屏冗余元素**：
   - 删除首屏右侧 3D 棱镜上的 `<svg>` 折线引线与 3 条浮字标注；让 `/token/brand/hero-prism.webp` 作为**纯雕塑级光影元素直接无缝融入首屏右侧暗场画布**（浅色模式下同样处理得克制优雅，绝不套硬边框卡片）；
   - 删除首屏中的 `BASE URL` 独立框（下方代码块第一行已有）与首屏下方巨大的 4 列 KPI 数字块（改为首屏底部一条极安静的 1px 细线规格条：`45 款公开模型 · Sonnet/Opus 固定约 4.2 折 · 149.4 t/s 参考吞吐 · OpenAI / Anthropic 原生协议`，数据全部动态取自 `catalog.json`）。
4. **删除 `QuickstartBuilder` 下方重复的 4 列支柱卡片**：顶栏已完整分列 `模型目录 / 客户端接入 / 故障排查 / 运行状态 / 企业方案`，彻底消除重复导航堆砌。

---

## 2. 首页 4 幕极简建筑级结构（总高目标 ~2,500px，区块间距 96px–120px）

### Act 1 — 极简雕塑级首屏（Together AI / Baseten 留白气场）
- 桌面端干净 2 栏（左 54% 文字 / 右 46% 无框融入画布的 `hero-prism.webp` 暗场雕塑，无边框、无引线、无浮标）。
- **主标题严格 2 行零孤字**：
  - 第 1 行（纯白 `#f7f8f8`，`font-size: clamp(2.85rem, 5.2vw, 4.25rem)`，`letter-spacing: -0.04em`，`line-height: 1.08`）：`一个接口，`
  - 第 2 行（银灰 + 琥珀橙数字强调，强制 `white-space: nowrap` 于桌面端防孤字）：`直连 <em>45 款</em>模型。`
- **极简 1 句话副标题**（单行/两行以内，克制有力，全部动态读取目录字段）：
  - `原生兼容 OpenAI 与 Anthropic 协议，Claude Sonnet 5.5 / Opus 5.5 固定约 4.2 折，一把 API Key 跑通全部主力模型。`（动态使用 `priceTag` 逻辑确保无硬编码/零漂移）
- **2 个锐利大尺寸按钮**：`获取 API Key →`（高对比橙底深字 `>= 7:1`）+ `联系销售`（极细 1px 线框）。
- **底部 1 条极安静的 1px 细线规格栏**（替代巨大 4 列 KPI 框）。

### Act 2 — 极简 6 行代码 + 结果无缝双拼（Replicate 精髓）
- 砍掉多层多余工具条，合并为**单行极净顶栏**（左：`Node.js` / `Python` / `curl` / `Claude Code` / `Codex CLI` 5 个下划线 Tab，右：`复制代码` + `按行预览`）。
- 每个示例代码精炼至 **6–10 行核心代码**（零冗余注释/样板），右侧响应紧凑清晰（诚实标注 `静态响应样例`，Node.js SSE 末尾保持 `\n\n` 终止空行，**严禁使用 `<pre>`** 确保 `dist-smoke` 命中 `QuickstartBuilder`）。
- 高度紧凑（~300px），一眼看完，绝不拖沓。

### Act 3 — 极简 5 行精选模型价目带（瑞士网格级规整）
- 无侧边栏、无大框套小框，纯 1px 水平细线分隔的 5 行模型规格带（每行仅 4 列：模型 ID + 厂商 | 计费与折扣 | 公开单价（原精度） | 控制台参考吞吐与接入链接）。
- 覆盖 Anthropic、OpenAI、DeepSeek 与 1 款按次生图代表模型，右上角清晰引导 `浏览全部 45 款模型与筛选目录 →`（跳转 `/token/pricing/`）。

### Act 4 — 极简本地配置台 + 安静的双栏团队询盘
- `QuickstartBuilder` 去掉多余外层视觉装饰，收紧间距与留白，呈现极简高质感暗场开发工具感（100% 保持 `#client`/`#model`/`#auth`/`#key` 纯内存安全与 `dist-smoke` 5/5 门禁）。
- `InquiryForm` 精简左侧文案与冗余列表，采用极度干净的双栏对齐排版（100% 保持 `[data-inquiry-root]`、`POST /token/api/inquiry` 与全部 7 个字段 ID）。

---

## 3. 全站子页同步保持简约克制与全绿门禁
- `/token/pricing/` 保留并打磨完整的 OpenRouter 左侧筛选 + List/Table 45 款模型目录与 CostCalculator；
- 顶栏、页脚、`/setup/`、`/fix/`、`/status/`、`/enterprise/`、`/aff/` 保持同一套克制简约的 1px 建筑级视觉语言；
- `npm.cmd run check`（36/36 单测 + 49 规范页 `verify-dist` + 5/5 `dist-smoke` + 密钥扫描）必须 100% 全绿。
