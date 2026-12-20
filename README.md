# 卡皮词元开发者站

独立的 Astro 5 静态站，使用 Node 22.20 和 npm 10。仓库不包含主站代码或部署配置。面向 Muse 的改动仅见 [集成规格](specs/muse-capy-top-integration.md)。

## 本地验收

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd run run-benchmark -- --dry-run
npm.cmd run dev
```

`check` 从数据校验和离线测试开始，连续生成两次发现文件并比较字节，之后执行类型检查、静态构建、产物验收、交互测试和密钥扫描。输出在根目录 `dist/`。构建使用进程环境的 `SITE_URL`，默认 https://docs.capy.top。变更域名后重跑完整验收，保持 canonical、站点地图与 Agent 文件一致。

## 数据与凭证

- 仅将凭证注入对应进程，变量名见 [.env.example](.env.example)。不要在仓库中保存密钥。脚本不会自动加载本地环境文件。
- `npm.cmd run sync-pricing -- --strict` 使用 `CAPY_ACCESS_TOKEN` 和 `CAPY_USER_ID` 同步授权定价。仅提供 `CAPY_API_KEY` 时只读取模型列表。列表状态不代表实调成功。
- 仅比较无专属折扣的默认公开分组按词元价格（阶梯、表达式、插件或未知计费模式一律标记不可比）。须由运营确认同步账号返回公开默认分组倍率后才能设置 `CAPY_CONFIRMED_PUBLIC_GROUP=true`；若响应未声明币种或标准配额，须另行确认采用 [New API 标准美元倍率](https://docs.newapi.pro/zh/docs/guide/console/settings/rate-settings) 后才能设置 `CAPY_CONFIRMED_USD=true`。顶层与行级币种或配额单位冲突时拒绝换算。卡皮未同步时页面仅做模拟。
- `npm.cmd run run-benchmark -- --strict` 会发起可能计费的真实请求。每个启用模型使用首选协议采一次，最多等待 45 秒。Messages 默认使用 X-Api-Key，可设置 `CAPY_ANTHROPIC_AUTH=bearer`。真实探针与清单、客户端验证彼此独立。结果保存在 `data/benchmarks.latest.json`，全失败时保留上次成功快照并标记过期；`--strict` 模式在出现鉴权失败或全量失败时返回非零退出码以触发工作流告警。
- 官方价格为核对日公开参考档位。Astra 采用 [OpenAI 标准短上下文价格](https://developers.openai.com/api/docs/pricing)，Carbon 采用 [Google 标准价](https://ai.google.dev/gemini-api/docs/pricing#gemini-4-carbon)，两者已按公开来源修订原规格中的近似值。

## 发布边界

PR 仅运行只读校验。main 通过校验、部署凭证齐全且版本仍为分支头时，才向独立 Cloudflare Pages 项目 `capy-growth` 上传产物。项目须已创建并使用 main 作为生产分支，部署凭证为 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID`。请将文档域名与该独立项目对应。

每小时第 23 分钟或手动触发刷新，缺少对应凭证时安全跳过；定价与测速独立采集，若已提供凭证但发生鉴权或全量失败，独立的 `report` 作业会返回非零状态暴露告警，同时不阻断另一路有效数据的发布。仅业务数据变化且 `origin/main` 未被并发推进时才提交，可复用工作流按实际新提交重新验收并发布；刷新与部署共享 `queue: max` 串行队列。
