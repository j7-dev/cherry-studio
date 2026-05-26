import type { AzureOpenAIProvider, ProviderType } from '@renderer/types'
import { isSystemProvider, type Provider, type SystemProviderId, SystemProviderIds } from '@renderer/types'
import { isAzureOpenAIProvider } from '@shared/aiCore/provider/utils'
import { CLAUDE_SUPPORTED_PROVIDERS } from '@shared/config/providers'

export const isAzureResponsesEndpoint = (provider: AzureOpenAIProvider) => {
  return provider.apiVersion === 'preview' || provider.apiVersion === 'v1'
}

export const getClaudeSupportedProviders = (providers: Provider[]) => {
  return providers.filter(
    (p) => p.type === 'anthropic' || !!p.anthropicApiHost || CLAUDE_SUPPORTED_PROVIDERS.includes(p.id)
  )
}

export const getAnthropicSupportedProviders = (providers: Provider[]) => {
  return providers.filter(isAnthropicSupportedProvider)
}

export const isAnthropicSupportedProvider = (provider: Provider) => {
  return provider.type === 'anthropic' || !!provider.anthropicApiHost
}

// j7 fork slim-down (2026-05)：原 6 個 provider（deepseek/baichuan/minimax/xirang/poe/cephalon）
// 都已從 system providers 中移除。保留空 array 以維持 fn signature。
const NOT_SUPPORT_ARRAY_CONTENT_PROVIDERS: readonly SystemProviderId[] = []

/**
 * 判断提供商是否支持 message 的 content 为数组类型。 Only for OpenAI Chat Completions API.
 */
export const isSupportArrayContentProvider = (provider: Provider) => {
  return (
    provider.apiOptions?.isNotSupportArrayContent !== true &&
    !NOT_SUPPORT_ARRAY_CONTENT_PROVIDERS.some((pid) => pid === provider.id)
  )
}

// j7 fork slim-down (2026-05)：poe / qiniu 已從 system providers 中移除。
const NOT_SUPPORT_DEVELOPER_ROLE_PROVIDERS: readonly SystemProviderId[] = []

/**
 * 判断提供商是否支持 developer 作为 message role。 Only for OpenAI API.
 */
export const isSupportDeveloperRoleProvider = (provider: Provider) => {
  return (
    provider.apiOptions?.isSupportDeveloperRole === true ||
    (isSystemProvider(provider) && !NOT_SUPPORT_DEVELOPER_ROLE_PROVIDERS.some((pid) => pid === provider.id))
  )
}

// j7 fork slim-down (2026-05)：mistral 已從 system providers 中移除。
const NOT_SUPPORT_STREAM_OPTIONS_PROVIDERS: readonly SystemProviderId[] = []

/**
 * 判断提供商是否支持 stream_options 参数。Only for OpenAI API.
 */
export const isSupportStreamOptionsProvider = (provider: Provider) => {
  return (
    provider.apiOptions?.isNotSupportStreamOptions !== true &&
    !NOT_SUPPORT_STREAM_OPTIONS_PROVIDERS.some((pid) => pid === provider.id)
  )
}

// j7 fork slim-down (2026-05)：lmstudio / gpustack 已從 system providers 中移除，
// 保留 ollama / nvidia（兩者皆在 keep list 內）。
const NOT_SUPPORT_QWEN3_ENABLE_THINKING_PROVIDER = ['ollama', 'nvidia'] as const satisfies SystemProviderId[]

/**
 * 判断提供商是否支持使用 enable_thinking 参数来控制 Qwen3 等模型的思考。 Only for OpenAI Chat Completions API.
 */
export const isSupportEnableThinkingProvider = (provider: Provider) => {
  return (
    provider.apiOptions?.isNotSupportEnableThinking !== true &&
    !NOT_SUPPORT_QWEN3_ENABLE_THINKING_PROVIDER.some((pid) => pid === provider.id)
  )
}

// j7 fork slim-down (2026-05)：groq 已從 system providers 中移除。
const SUPPORT_SERVICE_TIER_PROVIDERS = [SystemProviderIds.openai, SystemProviderIds['azure-openai']]

/**
 * 判断提供商是否支持 service_tier 设置
 */
export const isSupportServiceTierProvider = (provider: Provider) => {
  return (
    provider.apiOptions?.isSupportServiceTier === true ||
    provider.type === 'azure-openai' ||
    (isSystemProvider(provider) && SUPPORT_SERVICE_TIER_PROVIDERS.some((pid) => pid === provider.id))
  )
}

// j7 fork slim-down (2026-05)：groq 已從 system providers 中移除。
const NOT_SUPPORT_VERBOSITY_PROVIDERS: readonly SystemProviderId[] = []

/**
 * Determines whether the provider supports the verbosity option.
 * Only applies to system providers that are not in the exclusion list.
 * @param provider - The provider to check
 * @returns true if the provider supports verbosity, false otherwise
 */
export const isSupportVerbosityProvider = (provider: Provider) => {
  return (
    provider.apiOptions?.isNotSupportVerbosity !== true &&
    !NOT_SUPPORT_VERBOSITY_PROVIDERS.some((pid) => pid === provider.id)
  )
}

const SUPPORT_URL_CONTEXT_PROVIDER_TYPES = [
  'gemini',
  'vertexai',
  'anthropic',
  'azure-openai',
  'new-api'
] as const satisfies ProviderType[]

// j7 fork slim-down (2026-05)：cherryin 已從 system providers 中移除，
// 但 SystemProviderIdSchema enum 仍保留，這個 id check 對既存（軟刪）資料是 no-op。
export const isSupportUrlContextProvider = (provider: Provider) => {
  return (
    SUPPORT_URL_CONTEXT_PROVIDER_TYPES.some((type) => type === provider.type) ||
    provider.id === SystemProviderIds.cherryin
  )
}

const SUPPORT_GEMINI_NATIVE_WEB_SEARCH_PROVIDERS = ['gemini', 'vertexai'] as const satisfies SystemProviderId[]

/** 判断是否是使用 Gemini 原生搜索工具的 provider. 目前假设只有官方 API 使用原生工具 */
export const isGeminiWebSearchProvider = (provider: Provider) => {
  return SUPPORT_GEMINI_NATIVE_WEB_SEARCH_PROVIDERS.some((id) => id === provider.id)
}

// j7 fork slim-down (2026-05)：new-api / cherryin / aionly 都從 system providers 中移除，
// 主要靠 provider.type === 'new-api'（自訂 provider 仍可選此 type）判定。
export const isNewApiProvider = (provider: Provider) => {
  return provider.type === 'new-api'
}

/**
 * 判断是否为 OpenAI 兼容的提供商
 * @param {Provider} provider 提供商对象
 * @returns {boolean} 是否为 OpenAI 兼容提供商
 */
export function isOpenAICompatibleProvider(provider: Provider): boolean {
  return ['openai', 'new-api', 'mistral'].includes(provider.type)
}

export function isOpenAIProvider(provider: Provider): boolean {
  return provider.type === 'openai-response'
}

export function isAwsBedrockProvider(provider: Provider): boolean {
  return provider.type === 'aws-bedrock'
}

// Re-export from shared, for backward compatibility
export {
  isAnthropicProvider,
  isAzureOpenAIProvider,
  isCherryAIProvider,
  isGeminiProvider,
  isOllamaProvider,
  isPerplexityProvider,
  isVertexProvider
} from '@shared/aiCore/provider/utils'

export function isAIGatewayProvider(provider: Provider): boolean {
  return provider.type === 'gateway'
}

// j7 fork slim-down (2026-05)：perplexity 已從 system providers 中移除；保留 github / copilot（keep list）。
const NOT_SUPPORT_API_VERSION_PROVIDERS = ['github', 'copilot'] as const satisfies SystemProviderId[]

export const isSupportAPIVersionProvider = (provider: Provider) => {
  if (isSystemProvider(provider)) {
    return !NOT_SUPPORT_API_VERSION_PROVIDERS.some((pid) => pid === provider.id)
  }
  return provider.apiOptions?.isNotSupportAPIVersion !== false
}

// j7 fork slim-down (2026-05)：lmstudio / vertexai / aws-bedrock 已從 system providers 中移除，
// 保留 ollama / copilot（兩者皆在 keep list 內）。
export const NOT_SUPPORT_API_KEY_PROVIDERS: readonly SystemProviderId[] = ['ollama', 'copilot']

export const NOT_SUPPORT_API_KEY_PROVIDER_TYPES: readonly ProviderType[] = ['vertexai', 'aws-bedrock']

// https://platform.claude.com/docs/en/build-with-claude/prompt-caching#1-hour-cache-duration
// j7 fork slim-down (2026-05)：移除 aihubmix / openrouter 判定（兩者已從 system providers 中移除）。
export const isSupportAnthropicPromptCacheProvider = (provider: Provider) => {
  return provider.type === 'anthropic' || isNewApiProvider(provider) || isAzureOpenAIProvider(provider)
}
