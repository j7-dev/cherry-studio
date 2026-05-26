/**
 * RED 階段測試：renderer extensions array 縮減後的 invariant
 *
 * 這些測試預期失敗，因為 extensions/index.ts 的 extensions array 尚未縮減：
 * - 目前含有 15 個 extension（含 GoogleVertex、Bedrock、Perplexity 等）
 * - 實作後應只剩 2 個：OllamaExtension（name='ollama'）、GitHubCopilotExtension（name='github-copilot-openai-compatible'）
 */

import { describe, expect, it } from 'vitest'

import { extensions } from '../index'

const DELETED_EXTENSION_NAMES = [
  'google-vertex',
  'google-vertex-anthropic',
  'bedrock',
  'perplexity',
  'mistral',
  'huggingface',
  'gateway',
  'cerebras',
  'aihubmix',
  'newapi',
  'voyage',
  'togetherai',
  'groq'
]

describe('renderer extensions array 縮減後 invariant（Red 階段）', () => {
  it('renderer extensions array 只包含 ollama 與 github-copilot，長度為 2', () => {
    const names = extensions.map((ext) => ext.config.name)

    // 應包含的 2 個 extension
    expect(names).toContain('ollama')
    expect(names).toContain('github-copilot-openai-compatible')

    // 不應包含已刪除的 extension
    DELETED_EXTENSION_NAMES.forEach((deletedName) => {
      expect(names).not.toContain(deletedName)
    })

    // 總數應為 2
    expect(extensions).toHaveLength(2)
  })
})
