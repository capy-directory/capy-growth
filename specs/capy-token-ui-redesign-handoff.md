# `https://capy.top/token/` UI 视觉重塑与全站对齐交接文档

> **交接方向**：由 `capy-growth`（1000x 增长线程）移交至 `capy全站优化`（视觉与全站体验线程）  
> **分工边界**：`capy全站优化` 负责把 `https://capy.top/token/` 的首屏视觉、交互质感、品牌融合度做到一线 MaaS 官网水准；`1000x 增长` 线程专注获客分发、询盘承接、转化漏斗与真实进账。

---

## 1. 对标案例与设计方向（用户指定）

结合 `capy.top` 现有品牌元素（深色金融/情报质感、水豚 + 橘子视觉 IP、`shell.css` 字体与克制排版，**严禁廉价 AI 模板风**），吸收以下 5 个一线 MaaS 官网的核心设计：

1. **Together AI（首屏构图首选）**
   - 用克制的几何/流程结构或视觉焦点把「统一多模型推理路由」一眼讲清，画面有品牌辨识度；
   - 首屏同时明确给出 **获取 API Key（进入控制台）** 与 **联系销售 / 团队询价** 两个主入口。
2. **Replicate（开发者首页首选）**
   - 首屏紧接「一句话卖点」之后，把 **可切换语言/协议（Node / Python / curl / Claude Code / Codex）的调用示例** 与 **真实流式返回结果预览** 并排展示，让开发者 5 秒看懂怎么调、会返回什么。
3. **OpenRouter 模型目录（模型广场参考）**
   - 把 45 款真实在售模型做成可按厂商、类别（对话 / 生图）、价格档位筛选和横向比较的模型广场（突出真实 4.2 折 / 1.5–3 折 / 吞吐速率 / 缓存价）。
4. **fal（多模态生图展示参考）**
   - 控制台在售 10 款 `gemini-nano-banana-2.1` / `gemini-3.1-flash-image` / `gemini-3-pro-image` 按次生图模型（`Ⓥ 0.06–0.12 / 次`），可用真实作品陈列区承担产品演示作用。
5. **Baseten（企业级架构参考）**
   - 导航与模块层次清晰区分：模型 API 目录、客户端接入、故障排查、企业与团队高并发方案。

### 推荐单页落地页叙事顺序（`https://capy.top/token/`）
`一句话卖点（Together AI 构图 + Capy 视觉元素） → API 调用代码与返回结果双栏演示（Replicate） → 热门与全量 45 款模型价目广场（OpenRouter） + 生图作品区（fal） → 客户端接入工作台 → 首页直嵌团队 1 对 1 询价与开始接入`

---

## 2. 现有代码仓库与线上架构（零冲突、可直接接手）

- **前端与边缘 API 仓库**：`D:\开发项目\capy-growth`（GitHub：`https://github.com/capy-directory/capy-growth`，branch `main`）
- **技术栈**：Astro 5（`base: '/token'`）+ Tailwind v4 + TypeScript，构建命令 `npm.cmd run check`
- **线上路由架构（已生效，勿破坏）**：
  - `capy.top` 主站仍托管在 GitHub Pages，通过 Cloudflare Proxy（SSL `Full`）接入；
  - 独立 Cloudflare Worker `capy-token-router`（源码 [src/worker/token-router.ts](../src/worker/token-router.ts)）**仅拦截 `capy.top/token` 与 `capy.top/token/*`**，零跳转（HTTP 200）转发到独立 Cloudflare Pages 项目 `capy-growth`（`capy-growth.pages.dev`）；
  - `capy.top` 主站导航中目前指向 `/token/?card=1` 的链接可顺手改为 `/token/`（零侵入、更干净）。

---

## 3. 必须保留的增长与安全契约（红线）

改版视觉与组件时，请务必保持以下增长与安全能力 **100% 不打折**：

1. **真实数据源（禁止编造价格、延迟或客户 Logo）**
   - [data/catalog.json](../data/catalog.json)：45 款实查自 `api.capy.top/pricing` 的真实在售模型（35 对话 + 10 生图）；
   - [data/models.json](../data/models.json)、[data/clients.json](../data/clients.json)、[data/errors.json](../data/errors.json)：8 款主力模型 × 6 款客户端 = 34 组兼容接入页 + 8 个报错急救页。
2. **线上询盘落库 API 与 KV 绑定**
   - 首页底部与 `/token/enterprise/`、`/token/aff/` 的咨询提交均发往 `POST /token/api/inquiry`（由 [src/lib/inquiry-client.ts](../src/lib/inquiry-client.ts) 与 [src/worker/index.ts](../src/worker/index.ts) 处理，落库 Cloudflare KV `CAPY_GROWTH_KV` 并支持 `INQUIRY_WEBHOOK_URL` 实时推送）；
   - 请保留 `[data-inquiry-root]` 及对应字段 ID（`#inq-channel`、`#inq-contact`、`#inq-budget`、`#inq-case`、`#inq-hp`、`#inq-submit`、`#inq-status`）。
3. **本地配置器安全约束与全量校验门禁**
   - [QuickstartBuilder.astro](../src/components/QuickstartBuilder.astro) 保持密钥仅存浏览器内存（零 `<form>`、零 `localStorage` 写入、零网络上报）；
   - 禁止引入 Google Fonts / 被墙海外 CDN 与 `cherrystudio://` 含密链接；
   - 保留 49 个规范 SEO 页面、`/token/sitemap-index.xml`、`/token/llms.txt`、`/token/pricing.json`、`/token/SKILL.md`、`/.well-known/agent.json`；
   - 每次改动发布前必须通过 `npm.cmd run check`（单元测试 36/36 + `verify-dist` + `dist-smoke` 5/5 + 密钥扫描）。
