import { API_SERVER_DEFAULTS } from '@shared/config/constant'
import type { ApiServerConfig } from '@types'
import { v4 as uuidv4 } from 'uuid'

import { loggerService } from '../services/LoggerService'
import { reduxService } from '../services/ReduxService'

const logger = loggerService.withContext('ApiServerConfig')

class ConfigManager {
  private _config: ApiServerConfig | null = null
  /**
   * True when the currently cached config is a provisional fallback produced
   * because Redux was not ready yet (e.g. at boot). While provisional, `get()`
   * keeps retrying `load()` so the config self-heals to the real persisted key
   * once the renderer store becomes available.
   */
  private _provisional = false

  private generateApiKey(): string {
    return `cs-sk-${uuidv4()}`
  }

  async load(): Promise<ApiServerConfig> {
    try {
      const settings = await reduxService.select('state.settings')
      const serverSettings = settings?.apiServer
      let apiKey = serverSettings?.apiKey
      if (!apiKey || apiKey.trim() === '') {
        apiKey = this.generateApiKey()
        await reduxService.dispatch({
          type: 'settings/setApiServerApiKey',
          payload: apiKey
        })
      }
      const wasProvisional = this._provisional
      this._config = {
        enabled: serverSettings?.enabled ?? false,
        port: serverSettings?.port ?? API_SERVER_DEFAULTS.PORT,
        host: serverSettings?.host ?? API_SERVER_DEFAULTS.HOST,
        apiKey: apiKey
      }
      this._provisional = false
      if (wasProvisional) {
        logger.info('API server config loaded from Redux', { provisionalResolved: true })
      }
      return this._config
    } catch (error: any) {
      // Redux is not ready yet (typically at boot). Return a provisional config
      // so the server can start, but mark it provisional so `get()` keeps
      // retrying until the real persisted key is available. Do NOT persist this
      // throwaway key to Redux. Reuse the prior key if present so it stays stable
      // across retries.
      const apiKey = this._config?.apiKey ?? this.generateApiKey()
      logger.warn('Failed to load config from Redux, using provisional defaults (will retry)', { error })
      this._config = {
        enabled: false,
        port: API_SERVER_DEFAULTS.PORT,
        host: API_SERVER_DEFAULTS.HOST,
        apiKey
      }
      this._provisional = true
      return this._config
    }
  }

  async get(): Promise<ApiServerConfig> {
    if (!this._config || this._provisional) {
      await this.load()
    }
    if (!this._config) {
      throw new Error('Failed to load API server configuration')
    }
    return this._config
  }

  async reload(): Promise<ApiServerConfig> {
    return await this.load()
  }
}

export const config = new ConfigManager()
