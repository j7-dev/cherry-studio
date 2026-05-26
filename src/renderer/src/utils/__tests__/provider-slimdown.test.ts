/**
 * RED 階段測試：Provider util invariant — slim-down 後的陣列縮減驗證
 *
 * 這些測試預期失敗，因為 utils/provider.ts 尚未縮減對應陣列：
 * - NOT_SUPPORT_API_KEY_PROVIDERS 目前含 5 個元素，縮減後應只剩 2 個
 * - SUPPORT_SERVICE_TIER_PROVIDERS 目前含 groq，縮減後不應包含 groq
 * - NOT_SUPPORT_API_VERSION_PROVIDERS 目前含 perplexity，縮減後不應包含 perplexity
 *
 * 本檔案完全不依賴 @renderer/config/providers（避免 rehype-mathjax 傳遞依賴問題）。
 * 僅依賴 @renderer/utils/provider 的函式行為進行驗證。
 */

import { type Provider, SystemProviderIds } from '@renderer/types'
import { describe, expect, it, vi } from 'vitest'

import { isSupportAPIVersionProvider, isSupportServiceTierProvider, NOT_SUPPORT_API_KEY_PROVIDERS } from '../provider'

vi.mock('@renderer/store/settings', () => ({
  default: (state = { settings: {} }) => state
}))

vi.mock('@shared/config/providers', () => ({
  CLAUDE_SUPPORTED_PROVIDERS: []
}))

const createSystemProvider = (overrides: Partial<Provider> = {}): Provider => ({
  id: SystemProviderIds.openai,
  type: 'openai',
  name: 'OpenAI',
  apiKey: 'key',
  apiHost: 'https://api.openai.com',
  isSystem: true,
  models: [],
  ...overrides
})

describe('provider slim-down invariant（Red 階段）', () => {
  it('NOT_SUPPORT_API_KEY_PROVIDERS 應只包含保留的 provider：ollama 與 copilot（共 2 個）', () => {
    // 縮減前：['ollama', 'lmstudio', 'vertexai', 'aws-bedrock', 'copilot'] → 5 個
    // 縮減後（預期）：['ollama', 'copilot'] → 2 個
    // Red 階段：仍有 5 個 → toHaveLength(2) 失敗
    expect(NOT_SUPPORT_API_KEY_PROVIDERS).toHaveLength(2)
    expect(NOT_SUPPORT_API_KEY_PROVIDERS).toContain('ollama')
    expect(NOT_SUPPORT_API_KEY_PROVIDERS).toContain('copilot')

    // 被刪的 provider 不應再在清單中
    expect(NOT_SUPPORT_API_KEY_PROVIDERS).not.toContain('lmstudio')
    expect(NOT_SUPPORT_API_KEY_PROVIDERS).not.toContain('vertexai')
    expect(NOT_SUPPORT_API_KEY_PROVIDERS).not.toContain('aws-bedrock')
  })

  it('SUPPORT_SERVICE_TIER_PROVIDERS 應只包含 openai 與 azure-openai（移除 groq）', () => {
    // groq 被刪後，groq system provider 不應再被視為支援 service tier
    const groqProvider = createSystemProvider({ id: SystemProviderIds.groq })
    // 縮減前：groq 在清單中 → isSupportServiceTierProvider(groq) === true
    // 縮減後（預期）：groq 不在清單 → false
    // Red 階段：仍為 true → 斷言 false 失敗（符合 Red）
    expect(isSupportServiceTierProvider(groqProvider)).toBe(false)

    // openai 和 azure-openai 應仍為 true（保留）
    expect(isSupportServiceTierProvider(createSystemProvider({ id: SystemProviderIds.openai }))).toBe(true)
    expect(isSupportServiceTierProvider(createSystemProvider({ id: SystemProviderIds['azure-openai'] }))).toBe(true)
  })

  it('NOT_SUPPORT_API_VERSION_PROVIDERS 應只包含 github 與 copilot（移除 perplexity）', () => {
    // perplexity 被刪後，perplexity system provider 應支援 API version（不在禁止清單）
    const perplexityProvider = createSystemProvider({ id: SystemProviderIds.perplexity })
    // 縮減前：perplexity 在清單中 → isSupportAPIVersionProvider(perplexity) === false
    // 縮減後（預期）：perplexity 不在清單 → true
    // Red 階段：仍為 false → 斷言 true 失敗（符合 Red）
    expect(isSupportAPIVersionProvider(perplexityProvider)).toBe(true)

    // github 和 copilot 應仍為 false（保留在禁止清單）
    expect(isSupportAPIVersionProvider(createSystemProvider({ id: SystemProviderIds.github }))).toBe(false)
    expect(isSupportAPIVersionProvider(createSystemProvider({ id: SystemProviderIds.copilot }))).toBe(false)
  })
})
