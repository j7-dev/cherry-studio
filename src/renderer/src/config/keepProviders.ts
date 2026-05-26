/**
 * KEEP_PROVIDER_IDS — j7 fork provider slim-down 的單一來源
 *
 * 將「設定 > 模型提供者」頁面所顯示的 system provider 縮減為 9 個精選清單。
 * SYSTEM_PROVIDERS_CONFIG、PROVIDER_LOGO_MAP、PROVIDER_URLS、migration 208、
 * 以及任何需要「9 個保留 provider」判定的程式碼都應引用此模組，避免 magic array。
 *
 * 順序即為設定頁面顯示順序（Ollama 為預設）。
 */
import type { SystemProviderId } from '@renderer/types'

/**
 * 保留的 9 個 system provider id 清單（依設定頁面顯示順序）
 */
export const KEEP_PROVIDER_IDS: SystemProviderId[] = [
  'ollama',
  'anthropic',
  'openai',
  'gemini',
  'copilot',
  'github',
  'azure-openai',
  'grok',
  'nvidia'
]

/**
 * KEEP_PROVIDER_IDS 的 Set 版本，供 O(1) lookup 使用（migration、filter 等）
 */
export const KEEP_PROVIDER_ID_SET: ReadonlySet<string> = new Set<string>(KEEP_PROVIDER_IDS)
