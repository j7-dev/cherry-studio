// src/main/services/agents/services/claudecode/observe-hooks.ts
import type { HookCallback, HookCallbackMatcher, HookEvent } from '@anthropic-ai/claude-agent-sdk'
import type { LogContextData } from '@shared/config/logger'

/**
 * Minimal structural logger contract used by the observe hooks.
 * Matches the `debug` surface of `loggerService.withContext(...)` that we rely on
 * (variadic `LogContextData` rest param), so a real `LoggerService` is assignable
 * while the module stays trivially unit-testable with a `{ debug: vi.fn() }` mock.
 */
interface ObserveLogger {
  debug: (message: string, ...data: LogContextData) => void
}

/**
 * High-signal hook events to observe via no-op callbacks.
 *
 * `PreToolUse` is intentionally excluded: it already carries real work
 * (`rtkRewriteHook` + `preToolUseHook`) registered separately in index.ts, and
 * `preToolUseHook` already logs its own firing.
 *
 * Empirically verified (2026-05-29 spike): `includeHookEvents: true` emits ZERO
 * `hook_*` system messages in headless `query()` streaming mode, so registered
 * callbacks are the ONLY mechanism that observes hook firing.
 */
export const OBSERVE_HOOK_EVENTS: HookEvent[] = [
  'PostToolUse',
  'PostToolUseFailure',
  'Stop',
  'StopFailure',
  'SubagentStart',
  'SubagentStop',
  'PreCompact',
  'PostCompact',
  'UserPromptSubmit',
  'SessionStart',
  'SessionEnd',
  'Notification'
]

/**
 * Build a typecheck-safe no-op observe callback for a single hook event.
 *
 * The callback reads ONLY `input.hook_event_name` (the discriminant present on
 * every `HookInput` variant) and `input.session_id` (on `BaseHookInput`). It does
 * NOT read variant-specific fields such as `input.tool_name` (which would fail
 * `tsgo` with TS2339 on the discriminated union).
 *
 * Returning `{}` is a verified no-op: `{}` satisfies `SyncHookJSONOutput` (all
 * fields optional) and therefore the `HookCallback` return type
 * `Promise<HookJSONOutput>`. Live spike runs returning `{}` completed `success`.
 *
 * @param logger - structural logger (e.g. `loggerService.withContext(...)`)
 * @param event - the hook event this callback is registered under (for context)
 * @returns a `HookCallback` that logs firing and returns an empty no-op output
 */
export function createObserveHook(logger: ObserveLogger, _event: HookEvent): HookCallback {
  return async (input) => {
    logger.debug('hook fired', { event: input.hook_event_name, session_id: input.session_id })
    return {}
  }
}

/**
 * Build the `hooks` map fragment of observe callbacks for {@link OBSERVE_HOOK_EVENTS}.
 *
 * Each event maps to a single matcher with one no-op observe callback. The result
 * is meant to be spread into `Options.hooks` BEFORE the real `PreToolUse` matcher,
 * so that the existing `PreToolUse` work is never overwritten by the spread.
 *
 * @param logger - structural logger passed through to each callback
 * @returns a partial record of hook events to their observe matchers
 */
export function buildObserveHooks(logger: ObserveLogger): Partial<Record<HookEvent, HookCallbackMatcher[]>> {
  const hooks: Partial<Record<HookEvent, HookCallbackMatcher[]>> = {}
  for (const event of OBSERVE_HOOK_EVENTS) {
    hooks[event] = [{ hooks: [createObserveHook(logger, event)] }]
  }
  return hooks
}
