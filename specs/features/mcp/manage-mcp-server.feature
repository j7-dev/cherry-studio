@ignore @command
Feature: 管理 MCP Server（新增 / 啟停 / 移除）

  使用者可在 Settings → MCP 註冊外部 MCP Server，依 transport（stdio / sse /
  streamableHttp / inMemory）連線，並由 LLM 透過 tool calling 使用。

  來源：
    - src/main/services/MCPService.ts
    - src/main/services/mcp/ (transports, handlers)
    - src/renderer/src/store/mcp.ts
    - src/renderer/src/pages/settings/MCPSettings/
    - IPC: Mcp_AddServer / Mcp_RestartServer / Mcp_StopServer / Mcp_RemoveServer

  Background:
    Given Redux mcp.servers 目前為：
      | id  | name        | type   | isActive | is_builtin |
      | mc1 | filesystem  | inMemory | true   | true       |

  Rule: 前置（參數）- 新增 stdio 類型 MCP 必須提供 command

    Example: 新增 stdio 沒填 command
      Given 使用者開啟 "新增 MCP" 表單
      When 使用者選擇 type=stdio 但未填 command
      And 使用者點擊 "新增"
      Then 操作失敗，錯誤為"請輸入 command"

  Rule: 前置（參數）- 新增 sse / streamableHttp 必須提供 URL

    Example: 新增 SSE 沒填 URL
      Given 使用者開啟 "新增 MCP" 表單
      When 使用者選擇 type=sse 但未填 url
      Then 操作失敗，錯誤為"請輸入 URL"

  Rule: 後置（狀態）- 新增 MCP 後 Redux 與 main process 同步建立連線

    Example: 新增 stdio MCP
      Given 使用者填入：
        | name        | type  | command  | args                | isActive |
        | git-helper  | stdio | npx      | ["-y","mcp-git"]    | true     |
      When 使用者點擊 "新增"
      Then 操作成功
      And Redux mcp.servers 應新增該 server
      And IPC Mcp_AddServer 應被呼叫，main process 應 spawn 該 stdio process

  Rule: 後置（狀態）- 停用 MCP 後 main process kill 子程序

    Example: 停用 git-helper
      Given mcp.servers 內 git-helper isActive=true
      When 使用者切換 isActive 為 false
      Then Redux mcp.servers[git-helper].isActive 應為 false
      And IPC Mcp_StopServer 應被呼叫
      And 該 stdio 子程序應被結束

  Rule: 後置（狀態）- 移除 MCP 後 Redux 不再包含該 server

    Example: 移除 git-helper
      When 使用者點擊 git-helper 的 "刪除"
      Then Redux mcp.servers 不再包含 git-helper
      And IPC Mcp_RemoveServer 應被呼叫

  Rule: 後置（狀態）- 內建（is_builtin=true）MCP server 不允許刪除

    Example: 嘗試刪除 filesystem
      When 使用者點擊 filesystem 的 "刪除"
      Then 操作失敗，錯誤為"內建 MCP server 不可刪除"
      # CiC(GAP): 內建 MCP 是否真的禁止刪除？需確認 mcpSlice.deleteMCPServer 的實際行為。

  # CiC(BDY): Mcp_UploadDxt 的安裝包驗證 / 解壓 / 註冊流程未在此 Feature 展開。
  # CiC(BDY): builtin filesystem MCP 的 manualApprovalTools=[write, edit, delete]
  #           權限提示流程未在此 Feature 展開（屬於 tool-call 流程）。
