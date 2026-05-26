/**
 * @fileoverview Shared provider configuration for Claude Code and Anthropic API compatibility
 *
 * j7 fork Provider Slim-down (Wave A, 2026-05):
 *   - CLAUDE_OFFICIAL_SUPPORTED_PROVIDERS / CLAUDE_SUPPORTED_PROVIDERS reduced to empty arrays
 *     because all the listed providers (deepseek, moonshot, silicon, openrouter, …) have been
 *     removed from the curated 9-provider set.
 *   - SILICON_ANTHROPIC_COMPATIBLE_MODELS / isSiliconAnthropicCompatibleModel /
 *     SILICON_ANTHROPIC_API_HOST are kept as inert stubs so Code Tools (Q2=A, out of scope)
 *     continues to type-check. They have no runtime effect because the 'silicon' provider is
 *     no longer registered, so isSiliconAnthropicCompatibleModel() will simply never be hit
 *     with matching IDs.
 */

/**
 * @deprecated j7 fork slim-down: silicon provider removed; list emptied.
 * Retained as an exported symbol only to keep CodeToolsPage / apiServer utils
 * compiling without modification (Code Tools is explicitly out of slim-down scope).
 */
export const SILICON_ANTHROPIC_COMPATIBLE_MODELS: readonly string[] = []

const SILICON_ANTHROPIC_COMPATIBLE_MODEL_SET = new Set(SILICON_ANTHROPIC_COMPATIBLE_MODELS)

/**
 * @deprecated j7 fork slim-down: silicon provider removed.
 * Always returns false; retained for type compatibility with Code Tools page.
 */
export function isSiliconAnthropicCompatibleModel(modelId: string): boolean {
  return SILICON_ANTHROPIC_COMPATIBLE_MODEL_SET.has(modelId)
}

/**
 * @deprecated j7 fork slim-down: silicon provider removed.
 * Retained as an empty stub for callers that import the constant.
 */
export const SILICON_ANTHROPIC_API_HOST = ''

/**
 * j7 fork slim-down: All providers in the original list (deepseek, moonshot, zhipu, …)
 * have been removed from the curated 9-provider set; this list is now empty.
 *
 * @deprecated Retained as an exported symbol to keep CodeToolsPage compiling.
 */
export const CLAUDE_OFFICIAL_SUPPORTED_PROVIDERS: readonly string[] = []

/**
 * j7 fork slim-down: All providers in the original list (aihubmix, dmxapi, new-api,
 * cherryin, 302ai, plus CLAUDE_OFFICIAL_*) have been removed. Now empty.
 *
 * @deprecated Retained as an exported symbol for callers that still import it.
 */
export const CLAUDE_SUPPORTED_PROVIDERS: readonly string[] = []
