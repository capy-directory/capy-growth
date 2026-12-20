# `capy-bench`

Zero-dependency streaming **TTFT (Time to First Token)** & **TPS** benchmark CLI for any OpenAI Chat, OpenAI Responses, or Anthropic Messages compatible endpoint.

## Quick Start

```bash
# Dry run (validates protocol & endpoint with zero network traffic)
node bin/capy-bench.mjs --dry-run --protocol openai-responses --model gpt-6.2-sol

# Real streaming probe (reads API key strictly from environment variable)
export CAPY_API_KEY="YOUR_API_KEY"
node bin/capy-bench.mjs --base-url https://api.capy.top --protocol openai-chat --model gpt-6-luna --samples 3
```

## Why `capy-bench`?
- Supports all 3 modern streaming wire protocols (`openai-chat`, `openai-responses`, `anthropic-messages`).
- Never persists or prints your API key; works with any OpenAI/Anthropic compatible gateway.
- Separates TTFT, end-to-end TPS, generation-phase TPS, and character rate honestly.

Client setup configurator & troubleshooting guides: https://docs.capy.top/setup/
