/**
 * Type Tests for Merged Provider Types
 *
 * These tests validate that the auto-extraction and merging of provider types works correctly.
 * They use type-level assertions to ensure compile-time type safety.
 *
 * j7 fork Wave A slim-down notes:
 *   - coreExtensions reduced to 6 (openai, anthropic, azure, google, xai, openai-compatible)
 *     → deepseek/openrouter no longer in AppProviderId.
 *   - renderer extensions reduced to 2 (ollama, github-copilot-openai-compatible)
 *     → google-vertex/bedrock/perplexity/mistral/huggingface/gateway/cerebras/aihubmix/newapi/
 *       voyage/togetherai/groq removed.
 *   Type assertions for removed provider IDs are dropped from these tests.
 */

import { describe, expectTypeOf, it } from 'vitest'

import type { AppProviderId, AppProviderSettingsMap } from '../merged'
import { appProviderIds } from '../merged'

describe('Unified Provider Types', () => {
  describe('appProviderIds literal access', () => {
    it('should return canonical IDs with literal types', () => {
      // 别名 → 基础名（grok 別名 → xai）
      expectTypeOf(appProviderIds.grok).toEqualTypeOf<'xai'>()
      // 变体 → 自身（自反映射）
      expectTypeOf(appProviderIds['openai-chat']).toEqualTypeOf<'openai-chat'>()
    })
  })

  describe('AppProviderId - All Providers', () => {
    it('should include all core extension names', () => {
      type Check1 = 'openai' extends AppProviderId ? true : false
      type Check2 = 'anthropic' extends AppProviderId ? true : false
      type Check3 = 'google' extends AppProviderId ? true : false
      type Check4 = 'azure' extends AppProviderId ? true : false
      type Check5 = 'xai' extends AppProviderId ? true : false
      type Check6 = 'openai-compatible' extends AppProviderId ? true : false

      expectTypeOf<Check1>().toEqualTypeOf<true>()
      expectTypeOf<Check2>().toEqualTypeOf<true>()
      expectTypeOf<Check3>().toEqualTypeOf<true>()
      expectTypeOf<Check4>().toEqualTypeOf<true>()
      expectTypeOf<Check5>().toEqualTypeOf<true>()
      expectTypeOf<Check6>().toEqualTypeOf<true>()
    })

    it('should include the 2 remaining project extension names', () => {
      type CheckCopilot = 'github-copilot-openai-compatible' extends AppProviderId ? true : false
      type CheckOllama = 'ollama' extends AppProviderId ? true : false

      expectTypeOf<CheckCopilot>().toEqualTypeOf<true>()
      expectTypeOf<CheckOllama>().toEqualTypeOf<true>()
    })

    it('should include kept aliases (core + project)', () => {
      // Core aliases
      type CheckClaude = 'claude' extends AppProviderId ? true : false
      type CheckGemini = 'gemini' extends AppProviderId ? true : false
      type CheckGrok = 'grok' extends AppProviderId ? true : false

      // Project aliases (only github-copilot related survive)
      type CheckCopilot = 'copilot' extends AppProviderId ? true : false
      type CheckGithubCopilot = 'github-copilot' extends AppProviderId ? true : false

      expectTypeOf<CheckClaude>().toEqualTypeOf<true>()
      expectTypeOf<CheckGemini>().toEqualTypeOf<true>()
      expectTypeOf<CheckGrok>().toEqualTypeOf<true>()
      expectTypeOf<CheckCopilot>().toEqualTypeOf<true>()
      expectTypeOf<CheckGithubCopilot>().toEqualTypeOf<true>()
    })
  })

  describe('AppProviderId', () => {
    it('should merge core and project IDs', () => {
      // Core providers
      type Check1 = 'openai' extends AppProviderId ? true : false
      type Check2 = 'anthropic' extends AppProviderId ? true : false
      type Check3 = 'google' extends AppProviderId ? true : false
      type Check4 = 'azure' extends AppProviderId ? true : false
      type Check5 = 'xai' extends AppProviderId ? true : false

      // Project providers
      type Check6 = 'github-copilot-openai-compatible' extends AppProviderId ? true : false
      type Check7 = 'ollama' extends AppProviderId ? true : false

      expectTypeOf<Check1>().toEqualTypeOf<true>()
      expectTypeOf<Check2>().toEqualTypeOf<true>()
      expectTypeOf<Check3>().toEqualTypeOf<true>()
      expectTypeOf<Check4>().toEqualTypeOf<true>()
      expectTypeOf<Check5>().toEqualTypeOf<true>()
      expectTypeOf<Check6>().toEqualTypeOf<true>()
      expectTypeOf<Check7>().toEqualTypeOf<true>()
    })

    it('should accept string for dynamic providers', () => {
      type Check = string extends AppProviderId ? true : false
      expectTypeOf<Check>().toEqualTypeOf<true>()
    })
  })

  describe('AppProviderSettingsMap', () => {
    it('should map core provider IDs to their settings', () => {
      // OpenAI settings should have OpenAI-specific fields
      type OpenAISettings = AppProviderSettingsMap['openai']
      type HasBaseURL = 'baseURL' extends keyof OpenAISettings ? true : false
      type HasApiKey = 'apiKey' extends keyof OpenAISettings ? true : false

      expectTypeOf<HasBaseURL>().toEqualTypeOf<true>()
      expectTypeOf<HasApiKey>().toEqualTypeOf<true>()
    })

    it('should map project provider IDs to their settings', () => {
      // Project providers should have settings
      type OllamaSettings = AppProviderSettingsMap['ollama']
      type CopilotSettings = AppProviderSettingsMap['github-copilot-openai-compatible']

      // These should not be never
      type OllamaNotNever = [OllamaSettings] extends [never] ? false : true
      type CopilotNotNever = [CopilotSettings] extends [never] ? false : true

      expectTypeOf<OllamaNotNever>().toEqualTypeOf<true>()
      expectTypeOf<CopilotNotNever>().toEqualTypeOf<true>()
    })

    it('should map aliases to same settings as main ID', () => {
      // Core: 'claude' alias maps to anthropic settings
      type AnthropicByName = AppProviderSettingsMap['anthropic']
      type AnthropicByAlias = AppProviderSettingsMap['claude']
      expectTypeOf<AnthropicByName>().toEqualTypeOf<AnthropicByAlias>()

      // Project: 'copilot' alias maps to github-copilot-openai-compatible settings
      type CopilotByName = AppProviderSettingsMap['github-copilot-openai-compatible']
      type CopilotByAlias = AppProviderSettingsMap['copilot']
      expectTypeOf<CopilotByName>().toEqualTypeOf<CopilotByAlias>()
    })
  })
})
