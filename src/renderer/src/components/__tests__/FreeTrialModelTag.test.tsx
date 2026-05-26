/**
 * RED 階段測試：FreeTrialModelTag 在 slim-down 後應對 cherryin 提早 return null
 *
 * 目前狀況（Red 預期）：
 * - model.provider === 'cherryai' 時，元件會試圖渲染（雖然 providerId 可能為 undefined）
 * - cherryin 設定頁路由已不存在，渲染後點擊會 404
 *
 * 實作後（Green 目標）：
 * - 元件整體 return null（因為 cherryin 不再有 trial CTA target）
 * - 不渲染任何 DOM 節點
 *
 * 注意：目前 FreeTrialModelTag 在 model.provider !== 'cherryai' 時已 return null。
 * 測試聚焦於：provider === 'cherryai' 且 model.id 對應 cherryin 的情境 → 應 return null。
 */

import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@renderer/i18n/label', () => ({
  getProviderLabel: (id: string) => id ?? '未知 Provider'
}))

vi.mock('@renderer/services/NavigationService', () => ({
  default: { navigate: vi.fn() }
}))

vi.mock('@renderer/components/Popups/SelectModelPopup', () => ({
  SelectModelPopup: { hide: vi.fn() }
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k })
}))

vi.mock('lucide-react', () => ({
  ArrowUpRight: () => <span data-testid="arrow-up-right" />
}))

vi.mock('@renderer/components/IndicatorLight', () => ({
  default: () => <span data-testid="indicator-light" />
}))

vi.mock('@renderer/components/Tags/CustomTag', () => ({
  default: ({ children, onClick }: any) => <span onClick={onClick}>{children}</span>
}))

// Import 元件（放在 mock 之後）
import { FreeTrialModelTag } from '../FreeTrialModelTag'

describe('FreeTrialModelTag（Red 階段）', () => {
  it('model.provider 為 cherryai 且 model.id 對應 cherryin 時，應 return null（不渲染任何 DOM）', () => {
    // 目前 FreeTrialModelTag 在 model.provider === 'cherryai' 時「會」進入渲染流程
    // 實作後應直接 return null
    const { container } = render(
      <FreeTrialModelTag
        model={{
          id: 'Qwen/Qwen3-8B',
          name: 'Qwen3-8B',
          provider: 'cherryai',
          group: 'Qwen'
        }}
        showLabel={true}
      />
    )

    // 實作後：container.firstChild 應為 null（元件 return null）
    // Red 階段：元件仍在渲染（firstChild 不為 null），測試失敗
    expect(container.firstChild).toBeNull()
  })

  it('model.provider 不是 cherryai 時，應 return null（既有行為，保持不變）', () => {
    const { container } = render(
      <FreeTrialModelTag
        model={{
          id: 'gpt-4',
          name: 'GPT-4',
          provider: 'openai',
          group: 'chat'
        }}
        showLabel={true}
      />
    )

    // 既有行為：model.provider !== 'cherryai' → return null
    expect(container.firstChild).toBeNull()
  })
})
