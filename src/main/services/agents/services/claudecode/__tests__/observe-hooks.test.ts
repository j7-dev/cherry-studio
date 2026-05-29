import type { HookCallbackMatcher, HookEvent } from '@anthropic-ai/claude-agent-sdk'
import { describe, expect, it, vi } from 'vitest'

import { buildObserveHooks, createObserveHook, OBSERVE_HOOK_EVENTS } from '../observe-hooks'

const EXPECTED_EVENTS: HookEvent[] = [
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

describe('createObserveHook', () => {
  it('logs hook firing and resolves to a no-op output', async () => {
    const logger = { debug: vi.fn() }
    const callback = createObserveHook(logger as any, 'Stop')

    const input = { hook_event_name: 'Stop', session_id: 's1' } as any
    const result = await callback(input, undefined, { signal: new AbortController().signal })

    expect(result).toEqual({})
    expect(logger.debug).toHaveBeenCalledTimes(1)
    expect(logger.debug).toHaveBeenCalledWith('hook fired', { event: 'Stop', session_id: 's1' })
  })

  it('reads only discriminant + session_id, ignoring variant-specific fields', async () => {
    const logger = { debug: vi.fn() }
    const callback = createObserveHook(logger as any, 'PostToolUse')

    // tool_name present on the input must NOT leak into the logged context.
    const input = { hook_event_name: 'PostToolUse', session_id: 's2', tool_name: 'Bash' } as any
    await callback(input, 'tool-use-1', { signal: new AbortController().signal })

    expect(logger.debug).toHaveBeenCalledWith('hook fired', { event: 'PostToolUse', session_id: 's2' })
  })
})

describe('buildObserveHooks', () => {
  it('exports the 12 high-signal events excluding PreToolUse', () => {
    expect(OBSERVE_HOOK_EVENTS).toEqual(EXPECTED_EVENTS)
    expect(OBSERVE_HOOK_EVENTS).not.toContain('PreToolUse')
  })

  it('builds a matcher with one callback for each event and never PreToolUse', () => {
    const logger = { debug: vi.fn() }
    const hooks = buildObserveHooks(logger as any)

    const keys = Object.keys(hooks)
    expect(keys.sort()).toEqual([...EXPECTED_EVENTS].sort())
    expect(keys).toHaveLength(12)
    expect(keys).not.toContain('PreToolUse')

    for (const event of EXPECTED_EVENTS) {
      const matchers = hooks[event] as HookCallbackMatcher[]
      expect(matchers).toHaveLength(1)
      expect(matchers[0].hooks).toHaveLength(1)
      expect(typeof matchers[0].hooks[0]).toBe('function')
    }
  })

  it('wires the built callbacks to the provided logger', async () => {
    const logger = { debug: vi.fn() }
    const hooks = buildObserveHooks(logger as any)

    const stopMatchers = hooks.Stop as HookCallbackMatcher[]
    const input = { hook_event_name: 'Stop', session_id: 's3' } as any
    const result = await stopMatchers[0].hooks[0](input, undefined, { signal: new AbortController().signal })

    expect(result).toEqual({})
    expect(logger.debug).toHaveBeenCalledWith('hook fired', { event: 'Stop', session_id: 's3' })
  })
})
