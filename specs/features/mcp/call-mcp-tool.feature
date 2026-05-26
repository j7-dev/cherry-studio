@ignore @command
Feature: 呼叫 MCP Tool（含使用者授權）

  LLM 在對話中決定要呼叫某 MCP server 的 tool 時，Cherry 攔截該 tool call，
  必要時跳出授權對話框（toolPermissions slice），使用者同意後實際呼叫。
  對於 filesystem MCP 的 write / edit / delete，預設 manual approval。

  來源：
    - src/main/services/MCPService.ts (call-tool handler)
    - src/renderer/src/store/toolPermissions.ts
    - IPC: Mcp_CallTool / AgentToolPermission_Request / AgentToolPermission_Response

  Background:
    Given Redux mcp.servers 內有：
      | id  | name        | type     | isActive |
      | mc1 | filesystem  | inMemory | true     |
    And mc1.manualApprovalTools = ['write', 'edit', 'delete']
    And Redux toolPermissions 為空

  Rule: 前置（狀態）- 需要 manual approval 的 tool 必須先等使用者授權

    Example: filesystem.write 等待授權
      Given LLM 回傳 tool_call: { server: mc1, tool: write, args: {...} }
      When Cherry 處理該 tool_call
      Then 應跳出授權對話框
      And 不應呼叫 IPC Mcp_CallTool
      And 應透過 AgentToolPermission_Request 通知 renderer

  Rule: 後置（狀態）- 使用者拒絕授權後 tool_call 標記為 cancelled

    Example: 使用者拒絕 write
      Given 授權對話框正在等待使用者
      When 使用者點擊 "拒絕"
      Then AgentToolPermission_Response 帶 approved=false
      And 對話中對應 tool_call message block status 應為 'rejected'

  Rule: 後置（狀態）- 使用者同意後 tool 被實際呼叫並把結果回傳給 LLM

    Example: 使用者同意 write
      Given 授權對話框正在等待
      When 使用者點擊 "同意"
      Then AgentToolPermission_Response 帶 approved=true
      And IPC Mcp_CallTool 應被呼叫
      And 工具回傳結果應以 role=tool 的 message 加入對話
      And LLM 應收到該 tool result 並繼續生成

  Rule: 後置（狀態）- 非 manualApprovalTools 的 tool 直接呼叫不需授權

    Example: filesystem.read 直接呼叫
      Given LLM 回傳 tool_call: { server: mc1, tool: read, args: {...} }
      When Cherry 處理該 tool_call
      Then 不應跳出授權對話框
      And IPC Mcp_CallTool 應立即被呼叫

  # CiC(GAP): "永遠允許 / 永遠拒絕" 等記憶選項是否存在？toolPermissions slice 的結構需確認。
