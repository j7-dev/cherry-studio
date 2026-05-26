import type { Model } from '@renderer/types'
import type { FC } from 'react'

interface Props {
  model: Model
  showLabel?: boolean
}

/**
 * Free-trial 標籤元件。
 *
 * j7 fork slim-down：CherryIN/CherryAI 免費試用入口已移除（cherryin provider 刪除後路由失效）。
 * 元件統一回傳 null，保留 export 以維持既有引用點（SelectModelPopup 等）的 import 相容性。
 */

export const FreeTrialModelTag: FC<Props> = (_props) => {
  return null
}
