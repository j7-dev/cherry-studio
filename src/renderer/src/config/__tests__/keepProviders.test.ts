/**
 * KEEP_LIST 與 SYSTEM_PROVIDERS 縮減 invariant 測試
 *
 * 驗證：
 * - keepProviders.ts 已建立，KEEP_PROVIDER_IDS 含 9 個 id
 * - SYSTEM_PROVIDERS 已縮減至 9 個
 * - PROVIDER_LOGO_MAP / PROVIDER_URLS 不再含被刪 provider id
 *
 * 注意：因 @renderer/config/providers → @renderer/utils → @renderer/store 等鏈結
 * 在 jsdom 下會載入 rehype-mathjax/lib/svg.js 出錯，需先 mock 隔離。
 */

import { describe, expect, it, vi } from 'vitest'

// 隔離 rehype-mathjax 傳遞依賴（其 svg.js 入口在 jsdom 模組解析下失敗）
vi.mock('rehype-mathjax', () => ({ __esModule: true, default: vi.fn() }))
vi.mock('rehype-mathjax/svg', () => ({ __esModule: true, default: vi.fn() }))
vi.mock('rehype-mathjax/chtml', () => ({ __esModule: true, default: vi.fn() }))

import { KEEP_PROVIDER_ID_SET, KEEP_PROVIDER_IDS } from '@renderer/config/keepProviders'
import { PROVIDER_LOGO_MAP, PROVIDER_URLS, SYSTEM_PROVIDERS } from '@renderer/config/providers'

const EXPECTED_KEEP_IDS = [
  'ollama',
  'anthropic',
  'openai',
  'gemini',
  'copilot',
  'github',
  'azure-openai',
  'grok',
  'nvidia'
] as const

const DEPRECATED_PROVIDER_SAMPLES = [
  'cherryin',
  'silicon',
  'aihubmix',
  'deepseek',
  'moonshot',
  'zhipu',
  'mistral',
  'groq',
  'perplexity',
  'lmstudio',
  'vertexai',
  'gpustack',
  'aws-bedrock',
  'openrouter',
  'ppio',
  'tokenflux',
  '302ai',
  'aionly'
]

describe('KEEP_PROVIDER_IDS 與 SYSTEM_PROVIDERS 縮減 invariant（Red 階段）', () => {
  it('KEEP_PROVIDER_IDS 恰好包含 9 個 id，且順序正確', () => {
    // 預期：['ollama', 'anthropic', 'openai', 'gemini', 'copilot', 'github', 'azure-openai', 'grok', 'nvidia']
    expect(KEEP_PROVIDER_IDS).toHaveLength(9)
    expect(KEEP_PROVIDER_IDS).toEqual(EXPECTED_KEEP_IDS)
  })

  it('SYSTEM_PROVIDERS 只包含來自 KEEP_PROVIDER_IDS 的 provider，且長度為 9', () => {
    // 實作後 SYSTEM_PROVIDERS 應從 SYSTEM_PROVIDERS_CONFIG 縮減至 9 個
    expect(SYSTEM_PROVIDERS).toHaveLength(9)

    const systemProviderIds = SYSTEM_PROVIDERS.map((p: { id: string }) => p.id)
    systemProviderIds.forEach((id: string) => {
      expect(KEEP_PROVIDER_ID_SET.has(id)).toBe(true)
    })
  })

  it('PROVIDER_LOGO_MAP 的 keys 不包含已刪除的 provider id', () => {
    const logoMapKeys = Object.keys(PROVIDER_LOGO_MAP)

    DEPRECATED_PROVIDER_SAMPLES.forEach((deprecatedId) => {
      expect(logoMapKeys).not.toContain(deprecatedId)
    })
  })

  it('PROVIDER_URLS 不包含已刪除的 provider id', () => {
    const urlKeys = Object.keys(PROVIDER_URLS)

    DEPRECATED_PROVIDER_SAMPLES.forEach((deprecatedId) => {
      expect(urlKeys).not.toContain(deprecatedId)
    })
  })
})
