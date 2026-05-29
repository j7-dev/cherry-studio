import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { loggerService } from '@logger'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ClaudeStreamState, stripLocalCommandTags, transformSDKMessageToStreamParts } from '../transform'

const baseStreamMetadata = {
  parent_tool_use_id: null,
  session_id: 'session-123'
}

const uuid = (n: number) => `00000000-0000-0000-0000-${n.toString().padStart(12, '0')}`

describe('stripLocalCommandTags', () => {
  it('removes stdout wrapper while preserving inner text', () => {
    const input = 'before <local-command-stdout>echo "hi"</local-command-stdout> after'
    expect(stripLocalCommandTags(input)).toBe('before echo "hi" after')
  })

  it('strips multiple stdout/stderr blocks and leaves other content intact', () => {
    const input =
      '<local-command-stdout>line1</local-command-stdout>\nkeep\n<local-command-stderr>Error</local-command-stderr>'
    expect(stripLocalCommandTags(input)).toBe('line1\nkeep\nError')
  })

  it('if no tags present, returns original string', () => {
    const input = 'just some normal text'
    expect(stripLocalCommandTags(input)).toBe(input)
  })
})

describe('Claude → AiSDK transform', () => {
  it('handles tool call streaming lifecycle', () => {
    const state = new ClaudeStreamState({ agentSessionId: baseStreamMetadata.session_id })
    const parts: ReturnType<typeof transformSDKMessageToStreamParts>[number][] = []

    const messages: SDKMessage[] = [
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(1),
        event: {
          type: 'message_start',
          message: {
            id: 'msg-start',
            type: 'message',
            role: 'assistant',
            model: 'claude-test',
            content: [],
            stop_reason: null,
            stop_sequence: null,
            usage: {}
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(2),
        event: {
          type: 'content_block_start',
          index: 0,
          content_block: {
            type: 'tool_use',
            id: 'tool-1',
            name: 'Bash',
            input: {}
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(3),
        event: {
          type: 'content_block_delta',
          index: 0,
          delta: {
            type: 'input_json_delta',
            partial_json: '{"command":"ls"}'
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'assistant',
        uuid: uuid(4),
        message: {
          id: 'msg-tool',
          type: 'message',
          role: 'assistant',
          model: 'claude-test',
          content: [
            {
              type: 'tool_use',
              id: 'tool-1',
              name: 'Bash',
              input: {
                command: 'ls'
              }
            }
          ],
          stop_reason: 'tool_use',
          stop_sequence: null,
          usage: {
            input_tokens: 1,
            output_tokens: 0
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(5),
        event: {
          type: 'content_block_stop',
          index: 0
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(6),
        event: {
          type: 'message_delta',
          delta: {
            stop_reason: 'tool_use',
            stop_sequence: null
          },
          usage: {
            input_tokens: 1,
            output_tokens: 5
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(7),
        event: {
          type: 'message_stop'
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'user',
        uuid: uuid(8),
        message: {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'tool-1',
              content: 'ok',
              is_error: false
            }
          ]
        }
      } as SDKMessage
    ]

    for (const message of messages) {
      const transformed = transformSDKMessageToStreamParts(message, state)
      for (const part of transformed) {
        parts.push(part)
      }
    }

    const types = parts.map((part) => part.type)
    expect(types).toEqual([
      'start-step',
      'tool-input-start',
      'tool-input-delta',
      'tool-call',
      'tool-input-end',
      'finish-step',
      'tool-result'
    ])

    const finishStep = parts.find((part) => part.type === 'finish-step') as Extract<
      (typeof parts)[number],
      { type: 'finish-step' }
    >
    expect(finishStep.finishReason).toBe('tool-calls')
    expect(finishStep.usage).toMatchObject({ inputTokens: 1, outputTokens: 5, totalTokens: 6 })

    const toolResult = parts.find((part) => part.type === 'tool-result') as Extract<
      (typeof parts)[number],
      { type: 'tool-result' }
    >
    expect(toolResult.toolCallId).toBe('session-123:tool-1')
    expect(toolResult.toolName).toBe('Bash')
    expect(toolResult.input).toEqual({ command: 'ls' })
    expect(toolResult.output).toBe('ok')
  })

  it('handles tool calls without streaming events (no content_block_start/stop)', () => {
    const state = new ClaudeStreamState({ agentSessionId: '12344' })
    const parts: ReturnType<typeof transformSDKMessageToStreamParts>[number][] = []

    const messages: SDKMessage[] = [
      {
        ...baseStreamMetadata,
        type: 'assistant',
        uuid: uuid(20),
        message: {
          id: 'msg-tool-no-stream',
          type: 'message',
          role: 'assistant',
          model: 'claude-test',
          content: [
            {
              type: 'tool_use',
              id: 'tool-read',
              name: 'Read',
              input: { file_path: '/test.txt' }
            },
            {
              type: 'tool_use',
              id: 'tool-bash',
              name: 'Bash',
              input: { command: 'ls -la' }
            }
          ],
          stop_reason: 'tool_use',
          stop_sequence: null,
          usage: {
            input_tokens: 10,
            output_tokens: 20
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'user',
        uuid: uuid(21),
        message: {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'tool-read',
              content: 'file contents',
              is_error: false
            }
          ]
        }
      } as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'user',
        uuid: uuid(22),
        message: {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'tool-bash',
              content: 'total 42\n...',
              is_error: false
            }
          ]
        }
      } as SDKMessage
    ]

    for (const message of messages) {
      const transformed = transformSDKMessageToStreamParts(message, state)
      parts.push(...transformed)
    }

    const types = parts.map((part) => part.type)
    expect(types).toEqual(['tool-call', 'tool-call', 'tool-result', 'tool-result'])

    const toolCalls = parts.filter((part) => part.type === 'tool-call') as Extract<
      (typeof parts)[number],
      { type: 'tool-call' }
    >[]
    expect(toolCalls).toHaveLength(2)
    expect(toolCalls[0].toolName).toBe('Read')
    expect(toolCalls[0].toolCallId).toBe('12344:tool-read')
    expect(toolCalls[1].toolName).toBe('Bash')
    expect(toolCalls[1].toolCallId).toBe('12344:tool-bash')

    const toolResults = parts.filter((part) => part.type === 'tool-result') as Extract<
      (typeof parts)[number],
      { type: 'tool-result' }
    >[]
    expect(toolResults).toHaveLength(2)
    // This is the key assertion - toolName should NOT be 'unknown'
    expect(toolResults[0].toolName).toBe('Read')
    expect(toolResults[0].toolCallId).toBe('12344:tool-read')
    expect(toolResults[0].input).toEqual({ file_path: '/test.txt' })
    expect(toolResults[0].output).toBe('file contents')

    expect(toolResults[1].toolName).toBe('Bash')
    expect(toolResults[1].toolCallId).toBe('12344:tool-bash')
    expect(toolResults[1].input).toEqual({ command: 'ls -la' })
    expect(toolResults[1].output).toBe('total 42\n...')
  })

  it('handles streaming text completion', () => {
    const state = new ClaudeStreamState({ agentSessionId: baseStreamMetadata.session_id })
    const parts: ReturnType<typeof transformSDKMessageToStreamParts>[number][] = []

    const messages: SDKMessage[] = [
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(9),
        event: {
          type: 'message_start',
          message: {
            id: 'msg-text',
            type: 'message',
            role: 'assistant',
            model: 'claude-text',
            content: [],
            stop_reason: null,
            stop_sequence: null,
            usage: {}
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(10),
        event: {
          type: 'content_block_start',
          index: 0,
          content_block: {
            type: 'text',
            text: ''
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(11),
        event: {
          type: 'content_block_delta',
          index: 0,
          delta: {
            type: 'text_delta',
            text: 'Hello'
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(12),
        event: {
          type: 'content_block_delta',
          index: 0,
          delta: {
            type: 'text_delta',
            text: ' world'
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(13),
        event: {
          type: 'content_block_stop',
          index: 0
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(14),
        event: {
          type: 'message_delta',
          delta: {
            stop_reason: 'end_turn',
            stop_sequence: null
          },
          usage: {
            input_tokens: 2,
            output_tokens: 4
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(15),
        event: {
          type: 'message_stop'
        }
      } as SDKMessage
    ]

    for (const message of messages) {
      const transformed = transformSDKMessageToStreamParts(message, state)
      parts.push(...transformed)
    }

    const types = parts.map((part) => part.type)
    expect(types).toEqual(['start-step', 'text-start', 'text-delta', 'text-delta', 'text-end', 'finish-step'])

    const finishStep = parts.find((part) => part.type === 'finish-step') as Extract<
      (typeof parts)[number],
      { type: 'finish-step' }
    >
    expect(finishStep.finishReason).toBe('stop')
    expect(finishStep.usage).toMatchObject({ inputTokens: 2, outputTokens: 4, totalTokens: 6 })
  })

  it('emits each input_json_delta as incremental partial_json, not accumulated buffer', () => {
    const state = new ClaudeStreamState({ agentSessionId: baseStreamMetadata.session_id })
    const parts: ReturnType<typeof transformSDKMessageToStreamParts>[number][] = []

    // message_start + content_block_start for tool
    const setup: SDKMessage[] = [
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(40),
        event: {
          type: 'message_start',
          message: {
            id: 'msg-delta-test',
            type: 'message',
            role: 'assistant',
            model: 'claude-test',
            content: [],
            stop_reason: null,
            stop_sequence: null,
            usage: {}
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(41),
        event: {
          type: 'content_block_start',
          index: 0,
          content_block: {
            type: 'tool_use',
            id: 'tool-delta',
            name: 'Write',
            input: {}
          }
        }
      } as unknown as SDKMessage
    ]

    for (const msg of setup) {
      parts.push(...transformSDKMessageToStreamParts(msg, state))
    }

    // Send 3 incremental deltas that together form valid JSON
    const deltas = ['{"com', 'mand":"l', 's"}']
    for (let i = 0; i < deltas.length; i++) {
      const msg: SDKMessage = {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(42 + i),
        event: {
          type: 'content_block_delta',
          index: 0,
          delta: {
            type: 'input_json_delta',
            partial_json: deltas[i]
          }
        }
      } as unknown as SDKMessage
      parts.push(...transformSDKMessageToStreamParts(msg, state))
    }

    // Extract only tool-input-delta parts
    const inputDeltas = parts.filter((p) => p.type === 'tool-input-delta')

    expect(inputDeltas).toHaveLength(3)

    // Each delta should carry only its own fragment, NOT the accumulated buffer
    expect(inputDeltas[0].delta).toBe('{"com')
    expect(inputDeltas[1].delta).toBe('mand":"l')
    expect(inputDeltas[2].delta).toBe('s"}')
  })

  it('emits fallback text when Claude sends a snapshot instead of deltas', () => {
    const state = new ClaudeStreamState({ agentSessionId: '12344' })
    const parts: ReturnType<typeof transformSDKMessageToStreamParts>[number][] = []

    const messages: SDKMessage[] = [
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(30),
        event: {
          type: 'message_start',
          message: {
            id: 'msg-fallback',
            type: 'message',
            role: 'assistant',
            model: 'claude-test',
            content: [],
            stop_reason: null,
            stop_sequence: null,
            usage: {}
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'stream_event',
        uuid: uuid(31),
        event: {
          type: 'content_block_start',
          index: 0,
          content_block: {
            type: 'text',
            text: ''
          }
        }
      } as unknown as SDKMessage,
      {
        ...baseStreamMetadata,
        type: 'assistant',
        uuid: uuid(32),
        message: {
          id: 'msg-fallback-content',
          type: 'message',
          role: 'assistant',
          model: 'claude-test',
          content: [
            {
              type: 'text',
              text: 'Final answer without streaming deltas.'
            }
          ],
          stop_reason: 'end_turn',
          stop_sequence: null,
          usage: {
            input_tokens: 3,
            output_tokens: 7
          }
        }
      } as unknown as SDKMessage
    ]

    for (const message of messages) {
      const transformed = transformSDKMessageToStreamParts(message, state)
      parts.push(...transformed)
    }

    const types = parts.map((part) => part.type)
    expect(types).toEqual(['start-step', 'text-start', 'text-delta', 'text-end', 'finish-step'])

    const delta = parts.find((part) => part.type === 'text-delta') as Extract<
      (typeof parts)[number],
      { type: 'text-delta' }
    >
    expect(delta.text).toBe('Final answer without streaming deltas.')

    const finish = parts.find((part) => part.type === 'finish-step') as Extract<
      (typeof parts)[number],
      { type: 'finish-step' }
    >
    expect(finish.usage).toMatchObject({ inputTokens: 3, outputTokens: 7, totalTokens: 10 })
    expect(finish.finishReason).toBe('stop')
  })
})

describe('Phase 0 observability', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>
  let debugSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    errorSpy = vi.spyOn(loggerService, 'error')
    debugSpy = vi.spyOn(loggerService, 'debug')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('handleResultMessage error branch: enriches chunk with scalar signals and contains leaks', () => {
    const state = new ClaudeStreamState({ agentSessionId: 'session-err' })
    const usage = { input_tokens: 12, output_tokens: 34 }
    const message = {
      type: 'result',
      subtype: 'error_max_turns',
      terminal_reason: 'max_turns',
      errors: ['secret-ish detail'],
      permission_denials: [],
      num_turns: 3,
      duration_ms: 1234,
      total_cost_usd: 0.0042,
      usage,
      session_id: 'session-err',
      uuid: uuid(100),
      is_error: true,
      duration_api_ms: 1000,
      stop_reason: null,
      modelUsage: {}
    } as unknown as SDKMessage

    const chunks = transformSDKMessageToStreamParts(message, state)

    // Exactly ONE chunk of type 'error'.
    expect(chunks).toHaveLength(1)
    const chunk = chunks[0] as Extract<(typeof chunks)[number], { type: 'error' }>
    expect(chunk.type).toBe('error')

    // Enrichment: scalar/enum signals present on chunk.error.
    const error = chunk.error as Record<string, unknown>
    expect(error.terminal_reason).toBe('max_turns')
    expect(error.subtype).toBe('error_max_turns')
    expect(error.errors_count).toBe(1)
    expect(error.num_turns).toBe(3)
    expect(error.message).toBe('error_max_turns (max_turns): failed after 3 turns')
    expect(error.duration_ms).toBe(1234)
    expect(error.total_cost_usd).toBe(0.0042)
    expect(error.usage).toEqual(usage)

    // LEAK-CONTAINMENT REGRESSION LOCK: no raw strings/payloads reach the renderer-bound chunk.
    expect(error.errors).toBeUndefined()
    expect(error.raw).toBeUndefined()
    expect((chunk as Record<string, unknown>).providerMetadata).toBeUndefined()

    // logger.error: scalar signals only, NO errors/raw keys.
    expect(errorSpy).toHaveBeenCalledTimes(1)
    const errorCall = errorSpy.mock.calls[0]
    expect(errorCall[0]).toBe('Agent result error')
    const errorMeta = errorCall[1] as Record<string, unknown>
    expect(errorMeta.errors_count).toBe(1)
    expect(errorMeta).not.toHaveProperty('errors')
    expect(errorMeta).not.toHaveProperty('raw')

    // logger.debug: full errors array only at debug level.
    expect(debugSpy).toHaveBeenCalledTimes(1)
    const debugCall = debugSpy.mock.calls[0]
    expect(debugCall[0]).toBe('Agent result error details')
    expect((debugCall[1] as Record<string, unknown>).errors).toEqual(['secret-ish detail'])
  })

  it('handleResultMessage success branch: still emits finish with providerMetadata (unchanged)', () => {
    const state = new ClaudeStreamState({ agentSessionId: 'session-ok' })
    const usage = { input_tokens: 5, output_tokens: 7 }
    const message = {
      type: 'result',
      subtype: 'success',
      result: 'done',
      num_turns: 1,
      duration_ms: 500,
      duration_api_ms: 400,
      total_cost_usd: 0.001,
      usage,
      session_id: 'session-ok',
      uuid: uuid(101),
      is_error: false,
      stop_reason: null,
      modelUsage: {},
      permission_denials: []
    } as unknown as SDKMessage

    const chunks = transformSDKMessageToStreamParts(message, state)

    expect(chunks).toHaveLength(1)
    const finish = chunks[0] as Record<string, unknown>
    expect(finish.type).toBe('finish')
    const providerMetadata = finish.providerMetadata as Record<string, unknown>
    expect(providerMetadata.raw).toBeDefined()
    expect(providerMetadata.usage).toEqual(usage)
    expect(providerMetadata.durationMs).toBe(500)
    expect(providerMetadata.costUsd).toBe(0.001)
  })

  it('handleSystemMessage unknown subtype: emits zero chunks and logs once at debug', () => {
    const state = new ClaudeStreamState({ agentSessionId: 's' })
    const message = {
      type: 'system',
      subtype: 'hook_started',
      hook_event: 'Stop',
      hook_name: 'x',
      session_id: 's',
      uuid: uuid(102)
    } as unknown as SDKMessage

    const chunks = transformSDKMessageToStreamParts(message, state)

    expect(chunks).toHaveLength(0)
    expect(debugSpy).toHaveBeenCalledTimes(1)
    expect(debugSpy).toHaveBeenCalledWith('System message (unhandled subtype)', {
      subtype: 'hook_started',
      hook_event: 'Stop',
      hook_name: 'x',
      outcome: undefined
    })
  })

  it('handleSystemMessage known subtypes unaffected: init -> start + raw, compact_boundary -> raw', () => {
    const initState = new ClaudeStreamState({ agentSessionId: 's' })
    const initMessage = {
      type: 'system',
      subtype: 'init',
      session_id: 's',
      slash_commands: [],
      tools: [],
      uuid: uuid(103)
    } as unknown as SDKMessage

    const initChunks = transformSDKMessageToStreamParts(initMessage, initState)
    expect(initChunks.map((c) => c.type)).toEqual(['start', 'raw'])
    expect(debugSpy).not.toHaveBeenCalled()

    const compactState = new ClaudeStreamState({ agentSessionId: 's' })
    const compactMessage = {
      type: 'system',
      subtype: 'compact_boundary',
      session_id: 's',
      uuid: uuid(104)
    } as unknown as SDKMessage

    const compactChunks = transformSDKMessageToStreamParts(compactMessage, compactState)
    expect(compactChunks.map((c) => c.type)).toEqual(['raw'])
    expect(debugSpy).not.toHaveBeenCalled()
  })
})
