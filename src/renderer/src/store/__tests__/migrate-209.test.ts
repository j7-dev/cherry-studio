/**
 * Migration 209 — CherryAI full removal
 *
 * j7 fork CherryAI provider 全面移除：將所有指向 cherryai 的 model 重設為 ollama placeholder。
 * Migration 208 為保 free trial bridge 而把 cherryai 視為合法（不動），209 接手收尾。
 *
 * 涵蓋目標：
 *  - llm.defaultModel / quickModel / translateModel / topicNamingModel
 *  - assistants.defaultAssistant.model / .defaultModel
 *  - assistants.assistants[].model / .defaultModel
 *
 * 測試策略對齊 migrate-208.test.ts：vi.mock 隔離 migrate.ts 所有重型依賴，
 * 透過 createMigrate 直接執行 209 遷移並驗證結果。
 */

import { describe, expect, it, vi } from 'vitest'

// ─────────────────────────────────────────────────────────────────────────────
// 必須在 import migrate 之前 mock 所有重型依賴（與 migrate-208.test.ts 一致）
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
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const cherryAiModel = (id = 'qwen', name = 'Qwen') => ({
  id,
  name,
  provider: 'cherryai',
  group: 'Qwen'
})

const ollamaModel = { id: 'llama3', name: 'Llama 3', provider: 'ollama', group: 'Llama' }

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('migration 209: CherryAI full removal', () => {
  it('將 llm.defaultModel / quickModel / translateModel / topicNamingModel 指向 cherryai 的全數重設為 ollama placeholder', async () => {
    const state = {
      llm: {
        providers: [],
        defaultModel: cherryAiModel('Qwen/Qwen3-8B', 'Qwen3-8B'),
        quickModel: cherryAiModel('qwen-quick', 'Qwen Quick'),
        translateModel: cherryAiModel('qwen-translate', 'Qwen Translate'),
        topicNamingModel: cherryAiModel('qwen-topic', 'Qwen Topic'),
        settings: {}
      },
      _persist: { version: 208, rehydrated: false }
    }

    const migrated: any = await migrate(state as any, 209)

    expect(migrated.llm.defaultModel.provider).toBe('ollama')
    expect(migrated.llm.defaultModel.id).toBe('llama3')
    expect(migrated.llm.quickModel.provider).toBe('ollama')
    expect(migrated.llm.translateModel.provider).toBe('ollama')
    expect(migrated.llm.topicNamingModel.provider).toBe('ollama')
  })

  it('非 cherryai 的 model 應保持不變（不誤傷指向其他 provider 的設定）', async () => {
    const openaiModel = { id: 'gpt-4', name: 'GPT-4', provider: 'openai', group: 'OpenAI' }
    const anthropicModel = { id: 'claude', name: 'Claude', provider: 'anthropic', group: 'Anthropic' }

    const state = {
      llm: {
        providers: [],
        defaultModel: openaiModel,
        quickModel: anthropicModel,
        translateModel: ollamaModel,
        topicNamingModel: openaiModel,
        settings: {}
      },
      _persist: { version: 208, rehydrated: false }
    }

    const migrated: any = await migrate(state as any, 209)

    expect(migrated.llm.defaultModel).toEqual(openaiModel)
    expect(migrated.llm.quickModel).toEqual(anthropicModel)
    expect(migrated.llm.translateModel).toEqual(ollamaModel)
    expect(migrated.llm.topicNamingModel).toEqual(openaiModel)
  })

  it('將 assistants.defaultAssistant.model 與 .defaultModel 指向 cherryai 的重設為 ollama placeholder', async () => {
    const state = {
      llm: {
        providers: [],
        settings: {}
      },
      assistants: {
        defaultAssistant: {
          id: 'default',
          name: 'Default',
          model: cherryAiModel('Qwen/Qwen3-8B'),
          defaultModel: cherryAiModel('Qwen/Qwen3-8B')
        },
        assistants: []
      },
      _persist: { version: 208, rehydrated: false }
    }

    const migrated: any = await migrate(state as any, 209)

    expect(migrated.assistants.defaultAssistant.model.provider).toBe('ollama')
    expect(migrated.assistants.defaultAssistant.model.id).toBe('llama3')
    expect(migrated.assistants.defaultAssistant.defaultModel.provider).toBe('ollama')
  })

  it('將 assistants.assistants[].model / .defaultModel 指向 cherryai 的全數重設為 ollama placeholder', async () => {
    const openaiModel = { id: 'gpt-4', name: 'GPT-4', provider: 'openai', group: 'OpenAI' }
    const state = {
      llm: {
        providers: [],
        settings: {}
      },
      assistants: {
        defaultAssistant: { id: 'default', name: 'Default' },
        assistants: [
          {
            id: 'a1',
            name: 'Assistant 1',
            model: cherryAiModel('Qwen/Qwen3-8B'),
            defaultModel: cherryAiModel('Qwen/Qwen3-8B')
          },
          {
            id: 'a2',
            name: 'Assistant 2',
            model: openaiModel,
            defaultModel: cherryAiModel('Qwen/Qwen3-Next-80B-A3B-Instruct')
          },
          {
            id: 'a3',
            name: 'Assistant 3',
            model: openaiModel
          }
        ]
      },
      _persist: { version: 208, rehydrated: false }
    }

    const migrated: any = await migrate(state as any, 209)

    expect(migrated.assistants.assistants[0].model.provider).toBe('ollama')
    expect(migrated.assistants.assistants[0].defaultModel.provider).toBe('ollama')

    // assistant 2 的 model 是 openai 應保持，defaultModel 是 cherryai 應重設
    expect(migrated.assistants.assistants[1].model).toEqual(openaiModel)
    expect(migrated.assistants.assistants[1].defaultModel.provider).toBe('ollama')

    // assistant 3 的 model 是 openai 應保持
    expect(migrated.assistants.assistants[2].model).toEqual(openaiModel)
  })

  it('沒有 assistants 結構時也不應拋出例外', async () => {
    const state = {
      llm: {
        providers: [],
        defaultModel: cherryAiModel('Qwen/Qwen3-8B'),
        settings: {}
      },
      _persist: { version: 208, rehydrated: false }
    }

    let threw = false
    let migrated: any
    try {
      migrated = await migrate(state as any, 209)
    } catch {
      threw = true
    }

    expect(threw).toBe(false)
    expect(migrated.llm.defaultModel.provider).toBe('ollama')
  })

  it('當 llm 結構異常時（null），不應拋出例外，應回傳原始 state', async () => {
    const malformedState = {
      llm: null,
      _persist: { version: 208, rehydrated: false }
    }

    let result: any
    let threw = false
    try {
      result = await migrate(malformedState as any, 209)
    } catch {
      threw = true
    }
    expect(threw).toBe(false)
    expect(result).toBeDefined()
    expect(result.llm).toBeNull()
  })
})
