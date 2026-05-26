/**
 * RED 階段測試：Migration 208 — Provider slim-down to 9 curated set
 *
 * 這些測試預期全部失敗，原因：migration '208' 尚未加入 migrate.ts 的 migrateConfig。
 *
 * 測試策略：
 * - 本檔使用 vi.mock 隔離 migrate.ts 所有重型依賴（@renderer/databases、rehype-mathjax 等）
 * - 實作 migration 208 的邏輯，並透過 stub 的 createMigrate 驗證執行結果
 * - 因為 '208' key 尚不存在，migrate(state, 208) 會走 redux-persist 的 fallback（直接回傳
 *   208 以前最後一個 migration 的結果），不會觸發 filter 邏輯，斷言因此失敗
 *
 * 環境說明：
 * - migrate.ts 本身有複雜的傳遞依賴（@renderer/databases 引入 dexie，
 *   @renderer/services/* 引入 rehype-mathjax 等），這些在 jsdom 環境下有已知的套件問題。
 * - 本測試使用 vi.mock 將所有重型依賴替換為最小 stub，讓測試能正確收集並執行。
 */

import { describe, expect, it, vi } from 'vitest'

// ─────────────────────────────────────────────────────────────────────────────
// 必須在 import migrate 之前 mock 所有重型依賴
// ─────────────────────────────────────────────────────────────────────────────

vi.mock('@renderer/databases', () => ({
  default: {
    topics: { get: vi.fn(), put: vi.fn() },
    files: { toArray: vi.fn().mockResolvedValue([]) },
    knowledge_notes: { toArray: vi.fn().mockResolvedValue([]) }
  }
}))

vi.mock('@renderer/config/providers', () => ({
  SYSTEM_PROVIDERS: [],
  SYSTEM_PROVIDERS_CONFIG: {}
}))

vi.mock('@renderer/config/models', () => ({
  isFunctionCallingModel: vi.fn().mockReturnValue(false),
  isNotSupportTextDeltaModel: vi.fn().mockReturnValue(false),
  SYSTEM_MODELS: {
    defaultModel: [{ id: 'llama3', provider: 'ollama', name: 'Llama 3', group: 'Llama' }],
    quickAccessModel: []
  }
}))

vi.mock('@renderer/config/ocr', () => ({
  BUILTIN_OCR_PROVIDERS: [],
  BUILTIN_OCR_PROVIDERS_MAP: {},
  DEFAULT_OCR_PROVIDER: null
}))

vi.mock('@renderer/config/prompts', () => ({
  TRANSLATE_PROMPT: ''
}))

vi.mock('@renderer/config/sidebar', () => ({
  DEFAULT_SIDEBAR_ICONS: []
}))

vi.mock('@renderer/config/minapps', () => ({
  allMinApps: []
}))

vi.mock('@renderer/config/constant', () => ({
  DEFAULT_CONTEXTCOUNT: 5,
  DEFAULT_STREAM_OPTIONS_INCLUDE_USAGE: false,
  DEFAULT_TEMPERATURE: 0.7,
  isMac: false
}))

vi.mock('@renderer/hooks/useModel', () => ({
  getModel: vi.fn()
}))

vi.mock('@renderer/i18n', () => ({
  default: {
    language: 'en',
    t: (k: string) => k
  }
}))

vi.mock('@renderer/services/AssistantService', () => ({
  DEFAULT_ASSISTANT_SETTINGS: {},
  getDefaultAssistant: vi.fn()
}))

vi.mock('@renderer/store/preprocess', () => ({
  defaultPreprocessProviders: []
}))

vi.mock('@renderer/types', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@renderer/types')
  return {
    ...actual,
    isBuiltinMCPServer: vi.fn().mockReturnValue(false),
    isSystemProvider: vi.fn().mockImplementation((p: any) => p?.isSystem === true)
  }
})

vi.mock('@renderer/utils', () => ({
  getDefaultGroupName: vi.fn().mockReturnValue('Default'),
  getLeadingEmoji: vi.fn().mockReturnValue(''),
  runAsyncFunction: vi.fn(),
  uuid: vi.fn().mockReturnValue('mock-uuid')
}))

vi.mock('@renderer/utils/provider', () => ({
  isSupportArrayContentProvider: vi.fn().mockReturnValue(true),
  isSupportDeveloperRoleProvider: vi.fn().mockReturnValue(true),
  isSupportStreamOptionsProvider: vi.fn().mockReturnValue(true)
}))

vi.mock('@shared/config/constant', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@shared/config/constant')
  return { ...actual }
})

vi.mock('@reduxjs/toolkit', async () => {
  const actual = await vi.importActual('@reduxjs/toolkit')
  return { ...actual, nanoid: vi.fn().mockReturnValue('mock-nanoid') }
})

// ─────────────────────────────────────────────────────────────────────────────
// 現在 import migrate（所有依賴已 mock）
// ─────────────────────────────────────────────────────────────────────────────

import migrate from '../migrate'

// ─────────────────────────────────────────────────────────────────────────────
// Test Data Helpers
// ─────────────────────────────────────────────────────────────────────────────

const KEEP_IDS = ['ollama', 'anthropic', 'openai', 'gemini', 'copilot', 'github', 'azure-openai', 'grok', 'nvidia']

const DEPRECATED_IDS = [
  'silicon',
  'aihubmix',
  'cherryin',
  'deepseek',
  'moonshot',
  'zhipu',
  'yi',
  'stepfun',
  'baichuan',
  'qiniu',
  'together',
  'perplexity',
  'mistral',
  'groq',
  'cohere',
  'huggingface',
  'openrouter',
  'new-api',
  'ppio',
  'tokenflux',
  '302ai',
  'aionly',
  'lmstudio',
  'vertexai',
  'gpustack',
  'aws-bedrock',
  'voyageai',
  'cerebras',
  'minimax',
  'lingyi',
  'baidu-cloud',
  'bailian',
  'tencent-cloud-ti',
  'hunyuan',
  'zhinao',
  'modelscope',
  'bytedance',
  'infini',
  'ocoolai',
  'ph8',
  'burncloud',
  'longcat',
  'lanyun',
  'cephalon',
  'alayanew',
  'mimo',
  'sophnet',
  'fireworks',
  'hyperbolic',
  'aiproxy',
  'xirang',
  'jina',
  'gitee-ai',
  'o3',
  'zai',
  'poe'
]

function buildAllProviders() {
  return [
    ...KEEP_IDS.map((id) => ({ id, isSystem: true, name: id, type: 'openai', models: [] })),
    ...DEPRECATED_IDS.map((id) => ({ id, isSystem: true, name: id, type: 'openai', models: [] }))
  ]
}

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('migration 208: provider slim-down to 9 curated set（Red 階段）', () => {
  it('保留 9 個精選 system provider，並將其餘軟刪到 _deprecatedProviders', async () => {
    const allProviders = buildAllProviders()
    expect(allProviders.length).toBe(65)

    const state = {
      llm: {
        providers: allProviders,
        settings: {}
      },
      _persist: { version: 207, rehydrated: false }
    }

    const migrated: any = await migrate(state as any, 208)

    // 斷言：只保留 9 個
    // Red 階段：migration 208 不存在，redux-persist 回傳的是 207 migration 後的 state
    // providers 仍有 65 個 → 此斷言失敗
    expect(migrated.llm.providers).toHaveLength(9)

    const keptIds = migrated.llm.providers.map((p: any) => p.id)
    expect(keptIds).toEqual(expect.arrayContaining(KEEP_IDS))

    // 軟刪備份欄位應存在並含 56 個
    expect(migrated.llm._deprecatedProviders).toHaveLength(56)
    const deprecatedIds = migrated.llm._deprecatedProviders.map((p: any) => p.id)
    expect(deprecatedIds).toContain('silicon')
    expect(deprecatedIds).toContain('aihubmix')
    expect(deprecatedIds).toContain('cherryin')
  })

  it('不論 id 是否撞名，自訂 provider（isSystem=false）應保留在 providers 而非 _deprecatedProviders', async () => {
    const state = {
      llm: {
        providers: [
          // 撞名被刪 id，但 isSystem=false → 保留
          { id: 'silicon', isSystem: false, name: '我的矽谷', type: 'openai', models: [] },
          { id: 'ollama', isSystem: true, name: 'Ollama', type: 'openai', models: [] }
        ],
        settings: {}
      },
      _persist: { version: 207, rehydrated: false }
    }

    const migrated: any = await migrate(state as any, 208)

    const keptIds = migrated.llm.providers.map((p: any) => p.id)
    // 實作後：isSystem=false 的 silicon 應留在 providers
    expect(keptIds).toContain('silicon')
    expect(migrated.llm._deprecatedProviders ?? []).not.toContainEqual(
      expect.objectContaining({ id: 'silicon', isSystem: false })
    )
  })

  it('defaultModel/quickModel/translateModel/topicNamingModel 指向被刪 provider 時，重設為 ollama placeholder', async () => {
    const state = {
      llm: {
        providers: [{ id: 'ollama', isSystem: true, name: 'Ollama', type: 'openai', models: [] }],
        defaultModel: { id: 'Qwen/Qwen3-8B', name: 'Qwen3-8B', provider: 'silicon', group: 'Qwen' },
        quickModel: { id: 'deepseek-chat', name: 'DeepSeek Chat', provider: 'deepseek', group: 'DeepSeek' },
        translateModel: { id: 'groq-model', name: 'Groq Model', provider: 'groq', group: 'Groq' },
        topicNamingModel: { id: 'gpt-4', name: 'GPT-4', provider: 'aihubmix', group: 'OpenAI' },
        settings: {}
      },
      _persist: { version: 207, rehydrated: false }
    }

    const migrated: any = await migrate(state as any, 208)

    // 實作後：全部指向被刪 provider → 重設為 ollama placeholder
    // Red 階段：208 未實作 → models 保持不變 → 斷言失敗
    expect(migrated.llm.defaultModel.provider).toBe('ollama')
    expect(migrated.llm.defaultModel.id).toBe('llama3')
    expect(migrated.llm.quickModel.provider).toBe('ollama')
    expect(migrated.llm.translateModel.provider).toBe('ollama')
    expect(migrated.llm.topicNamingModel.provider).toBe('ollama')
  })

  it('defaultModel 指向 cherryai（免費試用橋接）時，不被 isDeadProvider 誤判，應保持不變', async () => {
    const state = {
      llm: {
        providers: [{ id: 'ollama', isSystem: true, name: 'Ollama', type: 'openai', models: [] }],
        defaultModel: { id: 'Qwen/Qwen3-8B', name: 'Qwen3-8B', provider: 'cherryai', group: 'Qwen' },
        settings: {}
      },
      _persist: { version: 207, rehydrated: false }
    }

    const migrated: any = await migrate(state as any, 208)

    // cherryai 是免費試用橋接，不應被視為 dead provider
    // 實作後此斷言通過（cherryai 保留）；Red 階段因 208 未實作，結果取決於 207 migration
    // 207 migration 僅處理 stepfun，不改 defaultModel → 此測試可能在 Red 階段通過
    // 但上面其他測試已確認 Red 狀態
    expect(migrated.llm.defaultModel.provider).toBe('cherryai')
    expect(migrated.llm.defaultModel.id).toBe('Qwen/Qwen3-8B')
  })

  it('清除 llm.settings.cherryIn 的 OAuth tokens（accessToken/refreshToken 歸空）', async () => {
    const state = {
      llm: {
        providers: [],
        settings: {
          cherryIn: {
            accessToken: 'abc123',
            refreshToken: 'def456'
          }
        }
      },
      _persist: { version: 207, rehydrated: false }
    }

    const migrated: any = await migrate(state as any, 208)

    // 實作後：tokens 應被清空
    // Red 階段：208 未實作 → tokens 保持 'abc123' / 'def456' → 斷言失敗
    expect(migrated.llm.settings.cherryIn.accessToken).toBe('')
    expect(migrated.llm.settings.cherryIn.refreshToken).toBe('')
  })

  it('當 llm 結構異常時（null/undefined/壞資料），不應拋出例外，應回傳原始 state', async () => {
    const malformedState = {
      llm: null,
      _persist: { version: 207, rehydrated: false }
    }

    let result: any
    let threw = false
    try {
      result = await migrate(malformedState as any, 208)
    } catch {
      threw = true
    }
    expect(threw).toBe(false)

    // 應回傳原始 state（catch path）
    expect(result).toBeDefined()
    expect(result.llm).toBeNull()
  })
})
