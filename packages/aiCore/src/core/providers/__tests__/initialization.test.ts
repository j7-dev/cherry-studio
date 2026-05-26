/**
 * RED 階段測試：coreExtensions 縮減後的 invariant
 *
 * 這些測試預期失敗，因為 initialization.ts 中的 coreExtensions 尚未縮減：
 * - 目前含有 CherryInExtension、DeepSeekExtension、OpenRouterExtension
 * - 實作後應只剩 6 個：openai, anthropic, azure, google, xai, openai-compatible
 */

import { describe, expect, it } from 'vitest'

import { coreExtensions } from '../core/initialization'

const EXPECTED_CORE_EXTENSION_NAMES = ['openai', 'anthropic', 'azure', 'google', 'xai', 'openai-compatible'] as const

const DELETED_EXTENSION_NAMES = ['cherryin', 'deepseek', 'openrouter']

describe('coreExtensions 縮減後 invariant（Red 階段）', () => {
  it('coreExtensions 包含 6 個保留的 extension，且排除 CherryIn/DeepSeek/OpenRouter', () => {
    const names = coreExtensions.map((ext) => ext.config.name)

    // 應包含 6 個保留的名稱
    EXPECTED_CORE_EXTENSION_NAMES.forEach((name) => {
      expect(names).toContain(name)
    })

    // 不應包含已刪除的名稱
    DELETED_EXTENSION_NAMES.forEach((deletedName) => {
      expect(names).not.toContain(deletedName)
    })

    // 總數應為 6（不含被刪除的 3 個）
    expect(coreExtensions).toHaveLength(6)
  })
})
