@ignore @command
Feature: 管理 HTTP API Server

  使用者可在 Settings → API Server 啟動 / 停止 / 重啟 內建 Express HTTP server，
  讓第三方程式 / IDE 透過 OpenAI-compatible API 使用 Cherry Studio 設定的
  Provider / Model / Knowledge Base / MCP / Agents。

  來源：
    - src/main/services/ApiServerService.ts
    - src/main/apiServer/server.ts + app.ts
    - IPC: ApiServer_Start / Stop / Restart / GetStatus
    - 設定：app_settings.apiServerConfig

  Background:
    Given app_settings.apiServerConfig：
      | host      | port  | enabled | apiKey       |
      | 127.0.0.1 | 23333 | false   | sk-cherry-1  |
    And API server 目前狀態為 stopped

  Rule: 前置（參數）- 啟動時 port 必須為 1024-65535 範圍

    Example: 非法 port 拒絕
      Given 使用者將 apiServerConfig.port 設為 22
      When 使用者點擊 "啟動"
      Then 操作失敗，錯誤為"Port 必須介於 1024-65535"
      # CiC(GAP): 實際 validation 規則需從 ApiServerService 確認

  Rule: 後置（狀態）- 啟動成功後 GetStatus 應回報 running

    Example: 啟動
      Given API server stopped
      When IPC ApiServer_Start 被呼叫
      Then API server 應在指定 port 監聽
      And IPC ApiServer_GetStatus 應回報 { status: 'running', port: 23333 }
      And ApiServer_Ready 事件應廣播至所有 windows

  Rule: 後置（狀態）- 停止後 GetStatus 回報 stopped

    Example: 停止
      Given API server running
      When IPC ApiServer_Stop 被呼叫
      Then ApiServer_GetStatus 應回報 { status: 'stopped' }

  Rule: 前置（參數）- 受保護 endpoint 需 Bearer token 認證

    Example: 沒帶 Authorization
      Given API server running
      When client 送 POST /v1/chat/completions 不帶 Authorization
      Then 回傳 401 Unauthorized

    Example: 帶錯誤 token
      When client 送 POST /v1/chat/completions 帶 Authorization: Bearer wrong-key
      Then 回傳 401 Unauthorized

    Example: 帶正確 token
      When client 送 POST /v1/chat/completions 帶 Authorization: Bearer sk-cherry-1
      Then 認證通過，轉交給對應 route handler

  Rule: 後置（回應）- /health 與 /api-docs 不需要認證

    Example: 公開 endpoint
      When client 送 GET /health 不帶 Authorization
      Then 回傳 200 { status: 'ok', timestamp, version }

    Example: Swagger docs
      When client 送 GET /api-docs
      Then 回傳 200 + Swagger UI HTML

  # CiC(BDY): IP allow-list / CORS 設定 / rate limiting 細節未在此 spec 展開。
  # CiC(GAP): port 衝突時的 fallback / 錯誤訊息行為需確認。
