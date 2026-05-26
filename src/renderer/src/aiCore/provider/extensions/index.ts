/**
 * Cherry Studio 项目特定的 Provider Extensions（j7 fork slim-down 後僅保留 2 個）
 *
 * 用於支援 runtime 動態匯入的 AI Providers。
 *
 * 移除的 extensions（對應 provider 已從 9 個 curated set 剔除）：
 * GoogleVertex / GoogleVertexAnthropic / Bedrock / Perplexity / Mistral / HuggingFace /
 * Gateway / Cerebras / AiHubMix / NewApi / Voyage / TogetherAI / Groq
 *
 * 對應的 npm 依賴（@ai-sdk/amazon-bedrock 等）暫時保留，依用戶要求僅縮減 extension 註冊，
 * 不動 packages/ai-sdk-provider/ 與 patches/。
 */

import type { ProviderV3 } from '@ai-sdk/provider'
import { ProviderExtension, type ProviderExtensionConfig } from '@cherrystudio/ai-core/provider'
import {
  createGitHubCopilotOpenAICompatible,
  type GitHubCopilotProviderSettings
} from '@opeoginni/github-copilot-openai-compatible'
import type { OllamaProviderSettings } from 'ollama-ai-provider-v2'
import { createOllama } from 'ollama-ai-provider-v2'

/**
 * GitHub Copilot Extension
 */
export const GitHubCopilotExtension = ProviderExtension.create({
  name: 'github-copilot-openai-compatible',
  aliases: ['copilot', 'github-copilot'] as const,
  supportsImageGeneration: false,
  create: (options?: GitHubCopilotProviderSettings) =>
    // GitHubCopilot並沒有完整實作 ProviderV3
    createGitHubCopilotOpenAICompatible(options) as unknown as ProviderV3
} as const satisfies ProviderExtensionConfig<
  GitHubCopilotProviderSettings,
  ProviderV3,
  'github-copilot-openai-compatible'
>)

/**
 * Ollama Extension
 */
export const OllamaExtension = ProviderExtension.create({
  name: 'ollama',
  supportsImageGeneration: false,
  create: (options?: OllamaProviderSettings) => createOllama(options)
} as const satisfies ProviderExtensionConfig<OllamaProviderSettings, ProviderV3, 'ollama'>)

/**
 * 所有專案特定的 Extensions（j7 fork slim-down: 僅 OllamaExtension + GitHubCopilotExtension）
 */
export const extensions = [OllamaExtension, GitHubCopilotExtension] as const
