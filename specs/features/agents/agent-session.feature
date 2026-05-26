@ignore @command
Feature: Agent Session 對話

  Session 是 Agent 的一次對話 thread，承載 messages 與 agent 的內部狀態
  （SDK 的 slash_commands、accessible_paths 等）。透過 HTTP API
  POST /v1/agents/:agentId/sessions/:sessionId/messages 驅動。

  來源：
    - src/main/services/agents/database/schema/sessions.schema.ts
    - src/main/services/agents/database/schema/messages.schema.ts
    - src/main/apiServer/routes/agents/ (sessions / messages sub-routes)
    - IPC: AgentSessionStream_Subscribe / AgentSessionStream_Chunk

  Background:
    Given SQLite agents 內有：
      | id  | name    | model           |
      | ag1 | MyAgent | openai:gpt-4o   |
    And SQLite sessions 內有：
      | id | agent_id | name      | model           |
      | s1 | ag1      | InitChat  | openai:gpt-4o   |

  Rule: 前置（狀態）- session 必須屬於指定 agent

    Example: agent / session 不匹配
      When POST /v1/agents/ag2/sessions/s1/messages
      Then 操作失敗，回傳 404，錯誤為"Session not found for this agent"

  Rule: 後置（狀態）- 送出 user message 後 session_messages 新增 user 與 agent role 各一筆

    Example: 送出 "你好"
      When POST /v1/agents/ag1/sessions/s1/messages 帶 body { content: "你好" }
      Then 回傳 200
      And SQLite session_messages 應新增一筆 role=user content="你好"
      And 待 agent 回覆完成後應新增 role=agent 的 content

  Rule: 後置（回應）- 串流訊息透過 IPC AgentSessionStream_Chunk 推送至 renderer

    Example: 串流回應
      Given renderer 已透過 AgentSessionStream_Subscribe 訂閱 sessionId=s1
      When agent 開始產生回覆
      Then renderer 應收到一連串 AgentSessionStream_Chunk 事件
      And 每個 chunk 包含部分內容與 metadata

  Rule: 後置（狀態）- AgentSessionStream_Abort 中斷生成

    Example: 中斷生成
      Given agent 正在串流回應中
      When renderer 觸發 AgentSessionStream_Abort（sessionId=s1）
      Then agent 應停止生成
      And session_messages 中該則 agent message 應標記為 aborted
      # CiC(GAP): aborted 狀態是儲存於 metadata 還是 content？需確認 schema。

  # CiC(BDY): tool_permissions 的 channel-level permission_mode（default/acceptEdits/
  #           bypassPermissions/plan）對 agent 行為的影響未在此 Feature 展開。
