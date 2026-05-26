import { getStoreProviders } from '@renderer/hooks/useStore'
import type { Model, Provider } from '@renderer/types'
import { getFancyProviderName } from '@renderer/utils'

export function getProviderName(model?: Model) {
  const provider = getProviderByModel(model)

  if (!provider) {
    return ''
  }

  return getFancyProviderName(provider)
}

export function getProviderNameById(pid: string) {
  const provider = getStoreProviders().find((p) => p.id === pid)
  if (provider) {
    return getFancyProviderName(provider)
  } else {
    return 'Unknown Provider'
  }
}

//FIXME: 和 AssistantService.ts 中的同名函数冲突
export function getProviderByModel(model?: Model) {
  const id = model?.provider
  return getStoreProviders().find((p) => p.id === id)
}

/**
 * j7 fork slim-down (2026-05)：
 * 原本支援 OAuth 與 Charge 的 6 個 provider（302ai / silicon / aihubmix / ppio / tokenflux / aionly）
 * 已從 system providers 中移除，這兩個 helper 統一回傳 false。
 * 保留 function signature 以維持既有引用點（ProviderSetting 等）的型別相容性。
 */

export function isProviderSupportAuth(_provider: Provider) {
  return false
}

export function isProviderSupportCharge(_provider: Provider) {
  return false
}

export function getProviderById(id: string) {
  return getStoreProviders().find((p) => p.id === id)
}
