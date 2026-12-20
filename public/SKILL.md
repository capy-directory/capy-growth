---
name: capy-api
description: 按客户端协议选择卡皮词元模型并生成本地配置
---

# 接入步骤

1. 从 https://capy.top/token/llms-full.txt 选择兼容组合，检查 availability 和验证状态。
2. 读取 https://capy.top/token/pricing.json。pending_sync、不可比或过期价格不能作为报价。
3. 仅使用下面的网关地址。OpenAI 使用 Bearer，Messages 使用 x-api-key 或 Bearer 二选一，并带 anthropic-version 2023-06-01。
4. 引用 CAPY_API_KEY 环境变量。不要向用户索取明文，不写入链接、日志、历史或仓库。
5. 仅在用户授权计费后按指南运行短请求，失败时参考 https://capy.top/token/fix/。

- openai-chat → https://api.capy.top/v1/chat/completions
- openai-responses → https://api.capy.top/v1/responses
- anthropic-messages → https://api.capy.top/v1/messages
