# Phase 0 — Agent Observability (executable plan)

> Adversarially hardened. ZERO behavior change to rendering, abort, persistence, retry, schema, IPC, or provider config. Observability-only: surface the SDK's already-computed error signals + discover which hook lifecycle events fire in headless `query()` streaming mode.

**Branch base:** `j7` → `refactor/agent`. Command: `git switch j7 && git switch -c refactor/agent`. Do NOT open a PR to `main` (V2 freeze); PR to `j7` if wanted.

## Why branch from `j7` (not `main`)

1. Target code physically lives on `j7` only — `index.ts:481-558/991/1012`, `transform.ts:708-768`. `main` tree diverges → invalidates every file:line target.
2. CLAUDE.md "features → v2" presumes a `v2` branch; none exists locally or on origin.
3. `main` frozen to `hotfix/*` critical-bug-only. This is additive observability, NOT a hotfix.

---

## INVARIANTS (verified against source)

- No DB migration/schema. No Redux slice. No new IPC channel. No provider change.
- No retry, no resume-on-error. Abort logic at `index.ts:1018-1030` (and the `isAborted` check) **untouched**.
- Existing `PreToolUse` array at `index.ts:543-549` (`rtkRewriteHook`, `preToolUseHook`) **untouched** — real auto-approve / RTK-rewrite work.
- The catch-all in `handleSystemMessage` emits **NO chunk** (today unknown subtypes silently `return []` → render-invariant preserved).
- The error chunk stays a **single** chunk of `type:'error'` (matches current `handleResultMessage`, avoids touching stream-close at `index.ts:991`).
- **Renderer-bound chunk carries only scalar/enum signals.** Raw `errors[]` strings and `raw: message` are NOT shipped on the error chunk (leak containment — see WI-1). Detail stays in logs.
- **Verified pre-change:** no renderer/channel consumer string-matches the old error message `Process failed after` (grep clean; only unrelated hit `BackupService.ts:235`). Re-run this grep on rebase before editing the message string.

---

## WI-1 — Enrich error-result observability

**Target:** `transform.ts`, `else` branch of `handleResultMessage` at **lines 759-766**.

### Security rationale (load-bearing — do not "simplify" away)

Error chunk emitted at `index.ts:985-988` as `{type:'chunk', chunk}` → consumed in `SessionMessageService` via `case 'chunk'` (NOT `case 'error'`) → `controller.enqueue(chunk)` → published **verbatim** to renderer when `rendererIsWatching` (`ChannelMessageHandler.ts:595-602`). `OutputSanitizer.sanitizeChannelOutput` applies **only to accumulated response text**, never to `providerMetadata`. Therefore the error branch must ship **scalar/enum signals only** — never `raw`/`errors[]`.

### Structural correctness (load-bearing)

AI SDK `error` part = `{ type:'error'; error: unknown }` (`ai/dist/index.d.ts:2680-2681`) — **no sibling `providerMetadata`**. Enrichment MUST nest **inside `error`** (typed `unknown`), keep the existing `as AgentStreamPart` cast. A sibling `providerMetadata` would be silently dropped by structurally-typed consumers.

### Change (pseudo-diff)

```ts
  } else {
    const {
      subtype, terminal_reason, errors, permission_denials,
      num_turns, duration_ms, total_cost_usd, usage, session_id
    } = message

    // LOG: detail at error level, but NO raw/errors[] strings (secret-leak containment).
    logger.error('Agent result error', {
      subtype,
      terminal_reason,
      errors_count: errors?.length ?? 0,
      permission_denials_count: permission_denials?.length ?? 0,
      num_turns, duration_ms, total_cost_usd, session_id
    })
    if (errors?.length) {
      logger.debug('Agent result error details', { session_id, errors }) // full errors only at debug
    }

    // RENDERER-BOUND CHUNK: scalar/enum signals only — no raw, no errors[] strings.
    chunks.push({
      type: 'error',
      error: {
        message: `${subtype}${terminal_reason ? ` (${terminal_reason})` : ''}: failed after ${num_turns} turns`,
        subtype, terminal_reason,
        errors_count: errors?.length ?? 0,
        permission_denials_count: permission_denials?.length ?? 0,
        num_turns, duration_ms, total_cost_usd, usage
      }
    } as AgentStreamPart)
  }
```

Notes: `terminal_reason` optional (sdk.d.ts:2726) → `?` guards handle `undefined`. `api_error_status` correctly **omitted** (it's on `SDKResultSuccess:2740`, not the error type). `usage` is numeric token counts (`NonNullableUsage`) → safe for renderer.

---

## WI-2 — Hook lifecycle observability

**Decision gate (resolved from SDK type doc — do NOT register no-op callbacks):**
Hook lifecycle observed via `type:'system'` messages (`hook_started`/`hook_progress`/`hook_response`, sdk.d.ts:2503-2539) flowing through `handleSystemMessage`. `includeHookEvents` docstring (1174-1183): messages emit "for all hook event types … independent of whether you register a JS callback." Registering no-op `Options.hooks` callbacks adds **zero** value and introduces a **HIGH typecheck blocker** (a shared callback reading `input.tool_name` fails `tsgo` — `tool_name` exists only on PreToolUse/PostToolUse/PostToolUseFailure/PermissionDenied inputs, not on the discriminated `HookInput` union).
→ **Do NOT touch the `hooks` block at `index.ts:543-549`.**

### Change A — enable hook-event emission

`index.ts`, in the `options` object, alongside `includePartialMessages: true` (line **537**):

```ts
      includePartialMessages: true,
      includeHookEvents: true, // Phase 0 observability: emit hook_started/progress/response system messages
```

Cost: only adds local `type:'system'` stream frames from the child process. Does NOT change prompt, token budget, or model output (sdk.d.ts:1175-1183).

### Change B — catch-all in `handleSystemMessage`

`transform.ts`, after the `else if (message.subtype === 'compact_boundary')` block (ends line **733**), before `return chunks` (line **735**):

```ts
  } else {
    // Phase 0 observability: surface previously-dropped system subtypes
    // (hook_started/progress/response, status, session_state_changed, etc.).
    // hook_event carries the actual HookEvent name. DO NOT log stdout/stderr/output (leak).
    const m = message as Record<string, unknown>
    logger.debug('System message (unhandled subtype)', {
      subtype: message.subtype,
      hook_event: m.hook_event,
      hook_name: m.hook_name,
      outcome: m.outcome
    })
  }
  return chunks
```

`debug` not `info` (system param spans ~17 subtypes; several fire every session). **For the spike only**, temporarily flip to `info`, revert before commit. TS-compile: `else` needs no narrowing → COMPILES; `as Record<string, unknown>` cast avoids TS2339.

---

## WI-3 — Spike protocol (resolve runtime unknown → produce the table)

### Log path & capture (dev app name = `CherryStudioDev`)

- `%APPDATA%\CherryStudioDev\logs\app.<TODAY>.log` (NOT `CherryStudio`).
- `logger.info`/`debug` **always** reach the file transport (dev winston level `silly`; env-gate at `LoggerService.ts:189-194` mutes only console). `logger.error` lands in both `app.<DATE>.log` AND `app-error.<DATE>.log`.
- Spike: temporarily set WI-2 catch-all to `logger.info` (revert before commit).

### Step 0 — RESOLVE THE UNKNOWN FIRST

Run ANY normal session with `includeHookEvents: true` (no callbacks), ≥1 tool call, finishes. Grep for `System message (unhandled subtype)`.
- **`hook_started`/`hook_response` appear** → confirmed; proceed with WI-2 as written (no callbacks). ← expected per docstring.
- **Do NOT appear** → fallback: register per-event no-op callbacks (one matcher per event key, early-return `{}`, log only `input.hook_event_name` + `input.session_id`, NEVER `input.tool_name`), WITHOUT touching existing `PreToolUse` array. Contingency only.

  ```ts
  const observe: HookCallback = async (input) => {
    logger.info('hook fired', { event: input.hook_event_name, session_id: input.session_id })
    return {}
  }
  ```

### Scenarios (run all three)

Set `CHERRY_AUTO_ALLOW_TOOLS=1`. Use a **builtin** session (`settingSources: []`, no soul) to avoid `SOUL_MODE_DISALLOWED_TOOLS` starving the run. Record exact config in the deliverable.

1. **Normal finish:** prompt makes ≥1 tool call (read a file) and finishes → expect `success` result + `Stop`/`SessionStart`/`PostToolUse` traffic.
2. **Forced `error_max_turns`:** `maxTurns: 1` + a prompt provably needing ≥2 turns ("Run tool A, then based on its output run tool B"). Verify `Agent result error` with `subtype:'error_max_turns'` in `app-error.<TODAY>.log`.
3. **Subagent induction:** prompt triggers the Task/Agent tool → makes `SubagentStart`/`SubagentStop`/`TaskCreated`/`TaskCompleted` interpretable (else those are FALSE NEGATIVES attributable to scenario, not headless mode).

### Grep (PowerShell)

```powershell
$log = "$env:APPDATA\CherryStudioDev\logs\app.$(Get-Date -f yyyy-MM-dd).log"
Select-String -Path $log -Pattern 'System message \(unhandled subtype\)','hook fired','Agent result error'
```

### Deliverable — three-way table (not single Y/N)

Per candidate `HookEvent`: `fired-via-system-message` | `fired-via-callback` (fallback only) | `not-observed` | `not-instrumented`. Candidate set (high-signal subset of the 27 in `HOOK_EVENTS:653`):
`PreToolUse, PostToolUse, PostToolUseFailure, Stop, StopFailure, SubagentStart, SubagentStop, PreCompact, PostCompact, UserPromptSubmit, SessionStart, SessionEnd, Notification, TaskCreated, TaskCompleted, InstructionsLoaded`.

`SessionStart`/`Setup` documented "always emitted." `Stop` should fire per assistant turn — confirm. `InstructionsLoaded` fork-relevant (`settingSources` toggled by `builtinRole`, index.ts:536). **Decides whether a later full-lifecycle-hooks (s08) investment is real or dead.**

---

## WI-4 — Tests

**File:** `__tests__/transform.test.ts` (existing; `test:main` = `vitest run --project main`, Node env).

### Logger spy plumbing (REQUIRED)

Global `@logger` mock (`tests/__mocks__/MainLoggerService.ts`) defines `error`/`info`/`debug` as plain methods (NOT `vi.fn()`); `withContext()` returns the singleton (same instance `transform.ts:33` captures). Spy the singleton:

```ts
import { loggerService } from '@logger'
let errorSpy, debugSpy
beforeEach(() => {
  errorSpy = vi.spyOn(loggerService, 'error')
  debugSpy = vi.spyOn(loggerService, 'debug')
})
afterEach(() => vi.restoreAllMocks())
```

### Cases

1. **Error branch — leak containment + enrichment.** Feed `SDKResultError` (`subtype:'error_max_turns'`, `terminal_reason:'max_turns'`, `errors:['secret-ish detail']`, `num_turns:3`, `permission_denials:[]`, `usage`, `duration_ms`, `total_cost_usd`, `session_id`). Assert:
   - Exactly ONE chunk, `chunk.type === 'error'`.
   - `chunk.error.terminal_reason === 'max_turns'`, `chunk.error.subtype === 'error_max_turns'`, `chunk.error.errors_count === 1`, `chunk.error.num_turns === 3`.
   - **Regression lock (leak containment):** `chunk.error.errors` undefined, `chunk.error.raw` undefined, `(chunk as any).providerMetadata` undefined.
   - `errorSpy` called with `errors_count === 1` and NO `errors`/`raw` keys; `debugSpy` called with full `errors` array.
2. **Success branch — regression (unchanged).** Still emits `finish` with `providerMetadata.raw`, `usage`, `durationMs`, `costUsd`.
3. **`handleSystemMessage` unknown subtype.** Feed `{type:'system', subtype:'hook_started', hook_event:'Stop', hook_name:'x', session_id, uuid}` (cast `as SDKMessage`). Assert ZERO chunks, `debugSpy` called once with `{ subtype:'hook_started', hook_event:'Stop', hook_name:'x', outcome: undefined }`.
4. **`handleSystemMessage` known subtype unaffected.** `init` → `start` + `raw`; `compact_boundary` → its `raw` chunk (regression).

---

## WI-5 — Build + commit

1. Revert the WI-2 spike-only `info` flip back to `debug`.
2. Iterate: `pnpm test:main`. **Final gate:** `pnpm build:check` (= `pnpm lint && pnpm openapi:check && pnpm test`). `lint` runs `tsgo` + `i18n:check` + Biome format-check; `test` runs ALL projects.
3. Format-only fail → `pnpm format`. (No new UI strings — log msgs + `error.message` are developer-facing diagnostics, consistent with the existing un-i18n'd string → `i18n:check` unaffected; confirm no UI string snuck in.)
4. Commit:
   ```
   git commit --signoff -m "feat(agents): observability for Claude Code result errors + hook lifecycle"
   ```
5. Lands on `refactor/agent`. Do NOT PR to `main`.

---

## Acceptance criteria

- `pnpm build:check` passes (lint+typecheck+i18n+format+openapi+all tests).
- WI-4 cases 1-4 pass, incl. leak-containment regression locks.
- WI-3 produces the three-way table; Step 0 has a recorded verdict on `includeHookEvents`-without-callbacks (+ fallback present if it failed).
- **`git diff --stat` sanity** — exactly two source files + one test file:
  ```
  transform.ts            | ~30 +-
  index.ts                |   1 +
  __tests__/transform.test.ts | ~80 +
  ```
  If `index.ts` shows more than the single `includeHookEvents: true` line → hooks invariant violated → revert. Zero changes to any `*.slice.ts`, `IpcChannel.ts`, Dexie schema, Drizzle schema/migrations, provider config.

---

## Non-goals (Phase 1+)

Retry/resume; error-classification policy; ACTIVE (blocking) hooks (`decision:'block'`, `continue:false`, `additionalContext`); scheduler 3-strike changes; any DB/schema/Redux slice/IPC/UI render change; shipping `errors[]` or `raw` to the renderer.

---

## Risk / rollback

| Risk | Severity | Mitigation |
|---|---|---|
| `errors[]`/`raw` leak to renderer unsanitized | HIGH (draft's real flaw) | WI-1 attaches scalars/enums only; WI-4 regression-locks absence. |
| `input.tool_name` typecheck failure | HIGH | Eliminated — no callbacks registered; fallback logs only `hook_event_name`+`session_id`. |
| Sibling `providerMetadata` silently dropped | MED | Enrichment nested under `error`, `as AgentStreamPart` cast retained. |
| Catch-all log spam at `info` | MED | Use `debug`; `info` only during spike, reverted in WI-5 step 1. |
| `error.message` string change breaks a consumer | LOW | Grep-verified no `Process failed after` consumer; re-grep on rebase. |
| Secret in `logger.error` payload | LOW | Error level logs `errors_count` only; full `errors[]` at `debug`. |

**Rollback:** single-commit `git revert <sha>` or drop `refactor/agent`. No data/schema/IPC migration to unwind.

**Runtime-only unknown (resolved by WI-3 Step 0, not assumed):** whether `includeHookEvents` emits `hook_*` for hook events with no registered JS callback. Docstring says yes; Step 0 confirms before relying, with no-op-callback fallback fully specified.

---

## WI-3 SPIKE RESULTS — empirical (2026-05-29, ollama + LiteLLM proxy)

**Setup:** standalone SDK harness driving the real `@anthropic-ai/claude-agent-sdk` `query()` against a LiteLLM proxy (`/v1/messages` → ollama `gemma4:e4b`), `includeHookEvents: true`, `settingSources: []`, `permissionMode: 'bypassPermissions'`. Runs: (1) plain text turn, (2) Bash-tool turn. NOTE: ollama/gemma is a fidelity LOWER BOUND, but hook firing is SDK/CLI-orchestrated (model-independent), so the MECHANISM findings are trustworthy.

### Observed (via registered no-op callbacks)
| HookEvent | Fired? | Mechanism |
|---|---|---|
| UserPromptSubmit | ✅ yes | callback |
| PreToolUse (Bash) | ✅ yes | callback |
| PostToolUse (Bash) | ✅ yes | callback |
| Stop | ✅ yes | callback |
| SessionStart | ❌ NOT observed (contradicts docstring "always emitted") | — |
| `includeHookEvents` `hook_*` system messages | ❌ ZERO emitted (with AND without callbacks) | — |
| PostToolUseFailure / StopFailure / SubagentStart / SubagentStop / PreCompact / PostCompact / SessionEnd / Notification | not exercised (gemma spawned no subagent, no compaction, short run) | — |

### DECISIVE FINDINGS (override earlier assumptions)
1. **`includeHookEvents: true` emits NOTHING hook-related** in headless `query()` streaming mode — no `hook_started/progress/response` system messages, with or without registered callbacks. → WI-2's original Change A + Change B deliver **ZERO hook observability** (the "dead observability that looks healthy" anti-pattern). The committed catch-all only logged `init` in the live run (no `status` either).
2. **The ONLY working hook mechanism is REGISTERED CALLBACKS.** A no-op callback that runs == the event fired.
3. **SessionStart "always emitted" (docstring) is FALSE** empirically (did not fire with `settingSources: []`).

→ **WI-2 REVISED below. Committed Change A/B stay (harmless; catch-all still defensible for any future non-hook subtype), but they are NOT the hook mechanism — the false comment on `includeHookEvents` must be corrected.**

## WI-2 (REVISED) — register no-op observe callbacks

Add typecheck-safe observe callbacks for candidate events to `index.ts` `options.hooks`, WITHOUT touching the existing `PreToolUse` array. Callback reads ONLY `input.hook_event_name` (discriminant, on every HookInput) + `input.session_id` (on BaseHookInput) → no TS2339; returns `{}` (verified no-op: live spike runs completed `success` with Stop/UserPromptSubmit callbacks returning `{}`).

Events (high-signal, excluding already-hooked PreToolUse): PostToolUse, PostToolUseFailure, Stop, StopFailure, SubagentStart, SubagentStop, PreCompact, PostCompact, UserPromptSubmit, SessionStart, SessionEnd, Notification.

Keep `includeHookEvents: true` but correct its comment (verified NOT to emit hook events in this SDK version). The `handleSystemMessage` catch-all stays as defensive logging.

## WI-2 REVERTED — observe callbacks removed (2026-05-29)

Live agent task (gemma4:31b-cloud / ollama cloud) failed with:
`AI_ProviderSpecificError: Error in hook callback hook_10: Error: Stream closed` … `Claude Code returned an error result: API Error: Content block not found`.

Root cause (two layers, confirmed via WI-1 result logging):
1. **Primary (upstream, not ours):** the backend produced `API Error: Content block not found` (content-block protocol mismatch, intermittent — same model succeeded on 05/28), which closed the SDK↔CLI stream.
2. **Secondary (the observe hooks):** a registered observe callback (hook_10) fired during teardown; the SDK's hook-result delivery (`sendRequest`) then hit the already-closed stream and threw `Stream closed`, which surfaced as a fatal `AI_ProviderSpecificError` and OBSCURED the real error. Worse, this race can fire at the normal end of a SUCCESSFUL task too → turning success into error.

**Decision: observe-hook registration removed entirely** (deleted `observe-hooks.ts` + test; removed the `...buildObserveHooks(logger)` spread from `options.hooks`). They were spike instrumentation only — the WI-3 findings above already stand. WI-1 (transform error enrichment) and `includeHookEvents`/catch-all stay (both safe; WI-1 is what diagnosed this).

**Lesson:** registering additional SDK hook callbacks is NOT a safe no-op — the result-delivery races stream teardown. Any future hook-based observability must tolerate (or avoid) post-close delivery; the SDK does not isolate hook-callback failures from the main result.
