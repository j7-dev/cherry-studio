/**
 * RED 階段測試：WelcomePage 移除 CherryIN OAuth CTA
 *
 * 這些測試預期失敗，因為 WelcomePage.tsx 尚未移除 CherryIN OAuth button：
 * - 目前仍渲染「login_cherryin」按鈕（CherryIN OAuth CTA）
 * - 實作後：移除 CherryIN OAuth button，只保留「Select Provider」CTA
 */

import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

// Mock 所有 WelcomePage 所依賴的重型模組
vi.mock('@logger', () => ({
  loggerService: {
    withContext: () => ({
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn()
    })
  }
}))

vi.mock('@renderer/assets/images/logo.png', () => ({ default: 'mock-logo.png' }))

vi.mock('@renderer/hooks/useProvider', () => ({
  useProvider: () => ({
    provider: { id: 'cherryin', apiKey: '', enabled: false, models: [] },
    updateProvider: vi.fn(),
    addModel: vi.fn()
  })
}))

vi.mock('@renderer/services/ApiService', () => ({
  fetchModels: vi.fn().mockResolvedValue([])
}))

vi.mock('@renderer/store', () => ({
  useAppStore: () => ({
    getState: () => ({
      llm: {
        providers: [{ id: 'ollama', enabled: true, models: [{ id: 'llama3' }] }]
      }
    })
  })
}))

vi.mock('@renderer/utils/oauth', () => ({
  oauthWithCherryIn: vi.fn()
}))

vi.mock('@renderer/pages/onboarding/components/ProviderPopup', () => ({
  default: {
    show: vi.fn().mockResolvedValue(undefined)
  }
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key
  })
}))

// 設定假 antd Divider / Button（避免 antd 依賴）
vi.mock('antd', () => ({
  Button: ({ children, onClick, loading }: any) => (
    <button onClick={onClick} data-loading={loading}>
      {children}
    </button>
  ),
  Divider: ({ children }: any) => <div>{children}</div>
}))

// Import 元件（放在 mock 之後）
import WelcomePage from '../WelcomePage'

describe('WelcomePage（Red 階段）', () => {
  it('移除 CherryIN OAuth button 後，不應渲染任何 CherryIN 相關文字', () => {
    render(
      <WelcomePage
        setStep={vi.fn()}
        // Phase 3 將移除此 prop；Wave A 階段 prop 仍存在，保留呼叫以維持 TS 型別相容
        setCherryInLoggedIn={vi.fn()}
      />
    )

    // 不應出現 CherryIN 相關 i18n key 或文字
    expect(screen.queryByText('onboarding.welcome.login_cherryin')).toBeNull()
    expect(screen.queryByText(/CherryIN/i)).toBeNull()
    expect(screen.queryByText(/cherryin/i)).toBeNull()
  })

  it('應渲染「Select Provider」作為主要 CTA 按鈕', () => {
    render(
      <WelcomePage
        setStep={vi.fn()}
        // Phase 3 將移除此 prop；Wave A 階段 prop 仍存在，保留呼叫以維持 TS 型別相容
        setCherryInLoggedIn={vi.fn()}
      />
    )

    // 實作後 WelcomePage 應只保留 Select Provider CTA
    // 以 i18n key 比對（t() 直接回傳 key）
    const selectProviderBtn = screen.queryByText('onboarding.welcome.other_provider')
    // 在 Red 階段這個按鈕存在（目前是次要按鈕）；但 login_cherryin 也存在（這才會失敗）
    // 實作後：login_cherryin 消失，other_provider 成為唯一/主要 CTA
    expect(selectProviderBtn).not.toBeNull()
  })
})
