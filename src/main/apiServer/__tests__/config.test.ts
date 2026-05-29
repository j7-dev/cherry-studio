import { beforeEach, describe, expect, it, vi } from 'vitest'

// Mock dependencies BEFORE importing the module under test.
// config.ts imports '../services/ReduxService' and '../services/LoggerService'
// via relative paths; from this test file they resolve to '../../services/*'.
vi.mock('../../services/ReduxService', () => ({
  reduxService: {
    select: vi.fn(),
    dispatch: vi.fn()
  }
}))

vi.mock('../../services/LoggerService', () => ({
  loggerService: {
    withContext: vi.fn(() => ({
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn()
    }))
  }
}))

const STORE_NOT_READY = () => Promise.reject(new Error('Timeout waiting for Redux store to be ready'))

const realSettings = (apiKey: string) => ({
  apiServer: {
    apiKey,
    enabled: true,
    port: 23333,
    host: '127.0.0.1'
  }
})

/**
 * The ConfigManager is exported as a singleton. To exercise a fresh instance per
 * test (resetting the private _config / _provisional fields) we reset the module
 * registry and re-import both the module under test and its mocked dependency so
 * the mock and the singleton share the same module instance.
 */
async function freshConfigModule() {
  vi.resetModules()
  const { config } = await import('../config')
  const { reduxService } = await import('../../services/ReduxService')
  const select = reduxService.select as ReturnType<typeof vi.fn>
  const dispatch = reduxService.dispatch as ReturnType<typeof vi.fn>
  select.mockReset()
  dispatch.mockReset()
  return { config, select, dispatch }
}

describe('ApiServer ConfigManager', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Regression: provisional config converges to the real persisted key', () => {
    it('returns a provisional config when Redux is not ready, then converges to the real apiKey on a later get()', async () => {
      const { config, select } = await freshConfigModule()

      // 1) Boot: Redux store is not ready yet -> load() throws internally.
      select.mockImplementationOnce(STORE_NOT_READY)
      const provisional = await config.get()
      expect(provisional.apiKey).toBeTruthy() // a fallback key is provisioned

      // 2) Redux becomes ready and exposes the REAL persisted key the renderer uses.
      select.mockResolvedValue(realSettings('cs-sk-REAL'))
      const converged = await config.get()

      // The server must converge to the real key, NOT keep serving the ghost key.
      expect(converged.apiKey).toBe('cs-sk-REAL')
      expect(converged.enabled).toBe(true)
      expect(converged.port).toBe(23333)
      expect(converged.host).toBe('127.0.0.1')
    })
  })

  describe('Provisional retries until Redux is ready', () => {
    it('re-invokes select on every get() while provisional, then caches once resolved', async () => {
      const { config, select } = await freshConfigModule()

      select.mockImplementation(STORE_NOT_READY)

      await config.get()
      const callsAfterFirst = select.mock.calls.length
      expect(callsAfterFirst).toBeGreaterThanOrEqual(1)

      await config.get()
      const callsAfterSecond = select.mock.calls.length
      expect(callsAfterSecond).toBeGreaterThan(callsAfterFirst) // still retrying

      // Redux ready now.
      select.mockResolvedValue(realSettings('cs-sk-REAL'))
      await config.get()
      const callsAfterResolve = select.mock.calls.length

      // Subsequent get() must NOT re-call select (no longer provisional, cached).
      await config.get()
      expect(select.mock.calls.length).toBe(callsAfterResolve)
    })
  })

  describe('Success path is unchanged', () => {
    it('generates and dispatches an apiKey when the persisted key is empty', async () => {
      const { config, select, dispatch } = await freshConfigModule()

      select.mockResolvedValue({
        apiServer: {
          apiKey: '',
          enabled: false,
          port: 23333,
          host: '127.0.0.1'
        }
      })
      dispatch.mockResolvedValue(undefined)

      const result = await config.get()

      expect(result.apiKey).toBeTruthy()
      expect(dispatch).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'settings/setApiServerApiKey', payload: result.apiKey })
      )
    })
  })

  describe('Provisional key stability', () => {
    it('keeps the same provisional apiKey across consecutive failing get() calls', async () => {
      const { config, select } = await freshConfigModule()

      select.mockImplementation(STORE_NOT_READY)

      const first = await config.get()
      const second = await config.get()

      expect(first.apiKey).toBe(second.apiKey)
    })
  })
})
