# LLMProvider（第三方系統）

第三方 LLM Provider API（OpenAI / Anthropic / Google / Mistral / Azure / Ollama / 等）。

## 描述

提供 Chat Completion / Embedding / Image Generation / Reranking 等 AI 模型服務的外部 API。Cherry Studio 透過 `@cherrystudio/ai-core` 的 HubProvider 抽象統一呼叫。

## 關鍵屬性

- **協定**：HTTP/HTTPS（OpenAI-compatible / Anthropic Messages / Google GenAI 等）
- **認證**：Bearer Token（API key） / OAuth（Copilot / Anthropic / CherryIN）
- **配額**：受第三方 rate limit / token quota 約束
- **可用性**：依使用者網路與第三方狀態而定
- **能力差異**：每個 provider 支援的 model 列表、modalities（vision / audio）、tool calling 行為皆不同

## 支援清單

OpenAI, Anthropic, Google, Azure OpenAI, AWS Bedrock, Google Vertex AI, Mistral, xAI, Perplexity, Cohere, Cerebras, Groq, Together AI, HuggingFace, Ollama (local), LMStudio (local), OpenRouter, GitHub Copilot, Voyage AI, Aihubmix, SiliconFlow, DMXAPI, TokenFlux, PPIO, OVMS (OpenVINO local)

## 主要互動入口

- `packages/aiCore/src/core/providers/` — Provider registry
- `src/renderer/src/aiCore/` — 舊版 middleware pipeline（migrating）
- `src/main/services/AnthropicService.ts` / `VertexAIService.ts` — 特殊 provider 整合
