@ignore @command
Feature: 管理 Assistant（建立 / 編輯 / 刪除 / 從 Preset 複製）

  Assistant 是使用者為特定用途設計的 AI 角色（含 system prompt、預設 model、推論設定）。
  可從 preset 模板複製，也可手動建立。

  來源：
    - src/renderer/src/store/assistants.ts
    - src/renderer/src/services/AssistantService.ts
    - src/renderer/src/pages/settings/AssistantSettings

  Background:
    Given 系統中有以下 providers：
      | id     | enabled |
      | openai | true    |
    And 系統中有以下 models：
      | id                  | provider |
      | openai:gpt-4o-mini  | openai   |
    And 系統中有以下 assistants：
      | id | name        | model_id            |
      | a1 | DefaultBot  | openai:gpt-4o-mini  |

  Rule: 前置（參數）- 建立 Assistant 時必須選擇可用 Model

    Example: 未選擇 Model 時建立失敗
      Given 使用者於建立 Assistant 表單未選擇任何 model
      When 使用者點擊 "建立"
      Then 操作失敗，錯誤為"請選擇 Model"

  Rule: 後置（狀態）- 新建立的 Assistant 應加入 Redux assistants 陣列

    Example: 建立新 Assistant
      Given 使用者開啟建立 Assistant 表單
      When 使用者輸入：
        | name        | prompt          | model_id           |
        | TranslateBot| 你是翻譯助手    | openai:gpt-4o-mini |
      And 使用者點擊 "建立"
      Then 操作成功
      And Redux assistants 應新增該記錄
      And 新 assistant 的 settings 應使用 DEFAULT_ASSISTANT_SETTINGS

  Rule: 後置（狀態）- 編輯 Assistant 設定後變更持久化

    Example: 調整 temperature
      Given 使用者開啟 a1 的設定
      When 使用者將 temperature 改為 0.2
      Then Redux assistants[a1].settings.temperature 應為 0.2
      And redux-persist 應將變更寫入 localStorage

  Rule: 後置（狀態）- 刪除 Assistant 應同時清理其 topics

    Example: 刪除 a1
      Given a1 有 topics [t1, t2]
      When 使用者刪除 a1 並確認
      Then Redux assistants 不再包含 a1
      And Dexie topics 中 t1 / t2 應被刪除
      # CiC(GAP): topics 是否同時刪除？或保留為 orphan？需確認實際 deleteAssistant 行為

  Rule: 後置（狀態）- 從 Preset 複製 Assistant 後可獨立編輯

    Example: 從 preset "翻譯專家" 複製
      Given 系統中有 preset "翻譯專家"
      When 使用者點擊該 preset 的 "新增為 Assistant"
      Then Redux assistants 應新增一筆，欄位與 preset 一致但 id 不同
      And 後續對該 Assistant 的編輯不影響 preset 本身

  # CiC(BDY): Tag / collapsedTags / unifiedListOrder（v2 deprecated）等
  #           UI 組織相關行為未在此 Feature 展開。
