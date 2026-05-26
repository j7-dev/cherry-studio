@ignore @command
Feature: 設定 Provider（新增 API Key、Host、啟用/停用）

  使用者於 Settings → Provider 頁面設定第三方 LLM Provider 的 API Key、API Host、
  並啟用/停用。Cherry Studio 預載 SYSTEM_PROVIDERS 清單（OpenAI、Anthropic、Google 等）。

  來源：
    - src/renderer/src/pages/settings/ProviderSettings
    - src/renderer/src/store/llm.ts
    - src/renderer/src/config/providers.ts (SYSTEM_PROVIDERS)
    - IPC: Provider_AddKey

  Background:
    Given 系統中有以下 providers（SYSTEM_PROVIDERS 預載）：
      | id        | name       | type      | enabled | apiKey | apiHost                    |
      | openai    | OpenAI     | openai    | true    |        | https://api.openai.com/v1  |
      | anthropic | Anthropic  | anthropic | true    |        | https://api.anthropic.com  |
      | ollama    | Ollama     | openai    | false   |        | http://localhost:11434/v1  |

  Rule: 前置（參數）- 新增 API Key 時必須非空字串

    Example: 空 API Key 拒絕
      Given 使用者開啟 OpenAI provider 設定
      When 使用者於 API Key 欄位送出空字串
      Then 操作失敗，錯誤為"API Key 不能為空"

  Rule: 後置（狀態）- 新增 API Key 後持久化於 Redux llm.providers

    Example: 填入 OpenAI key
      Given OpenAI provider 目前 apiKey 為空
      When 使用者輸入 "sk-test-abc123" 並儲存
      Then Redux llm.providers[openai].apiKey 應為 "sk-test-abc123"

  Rule: 後置（狀態）- 啟用/停用 Provider 後 model selector 同步更新

    Example: 啟用 Ollama
      Given Ollama provider enabled = false
      When 使用者開啟 Ollama 並儲存
      Then Redux llm.providers[ollama].enabled 應為 true
      And Assistant model selector 應出現 Ollama 的 models

  Rule: 後置（狀態）- 自訂 Provider 可新增（type=openai-compatible）

    Example: 新增自訂 OpenAI-compatible endpoint
      Given 使用者開啟 "新增 Provider" 對話框
      When 使用者輸入：
        | name        | type              | apiHost                     |
        | MyProvider  | openai-compatible | http://localhost:8080/v1    |
      Then Redux llm.providers 應包含 MyProvider
      And 該 provider 應預設 enabled = false 待使用者啟用
      # CiC(GAP): 是否預設 enabled 需從 ProviderSettings 元件邏輯確認

  # CiC(BDY): 連線測試（test connection / fetch models）流程未在此 Feature 展開。
  # CiC(BDY): VertexAI / AwsBedrock / CherryIN 的特殊認證流程（OAuth / service account /
  #           refresh token 機制）獨立成各自 features。
