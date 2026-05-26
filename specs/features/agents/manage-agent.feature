@ignore @command
Feature: 管理 Agent（v2 子系統）

  > **NOTE**: Agents 子系統正在進行 v2 重構（@deprecated header in main branch）。
  > 此 Feature 反映 main branch 當前的快照行為，v2 完成後需重寫。

  Agent 是新一代 AI 角色（與舊 Assistant 並存於 v1，v2 將統一）。
  資料持久化於 SQLite（Drizzle / LibSQL），路徑：`{userData}/Data/agents.db`。

  來源：
    - src/main/services/agents/database/schema/agents.schema.ts
    - src/main/apiServer/routes/agents/
    - src/renderer/src/pages/agents/

  Background:
    Given SQLite agents 表為空
    Given Redux llm.providers 包含啟用的 openai provider
    Given 系統中有 model id = "openai:gpt-4o"

  Rule: 前置（參數）- 建立 Agent 必須提供 name 與 model

    Example: 缺少 model 時失敗
      When POST /v1/agents 帶 body { name: "MyAgent" }（缺 model）
      Then 操作失敗，回傳 400，錯誤為"Missing required field: model"

  Rule: 後置（狀態）- 建立 Agent 後 SQLite 應新增記錄

    Example: 建立 MyAgent
      When POST /v1/agents 帶 body：
        | name     | type    | model           | instructions      |
        | MyAgent  | claude  | openai:gpt-4o   | 你是程式碼助手    |
      Then 回傳 201
      And SQLite agents 表應新增該記錄
      And response body 應包含自動產生的 id (UUID) 與 created_at / updated_at

  Rule: 後置（狀態）- 更新 Agent 後 updated_at 變更

    Example: PATCH 更新 model
      Given SQLite agents 內有 MyAgent (id=ag1, model="openai:gpt-4o")
      When PATCH /v1/agents/ag1 帶 body { model: "openai:gpt-4o-mini" }
      Then 回傳 200
      And SQLite agents[ag1].model 應變更為 "openai:gpt-4o-mini"
      And SQLite agents[ag1].updated_at 應為當前時間戳

  Rule: 後置（狀態）- 刪除 Agent 為 soft delete（deleted_at 設值）

    Example: DELETE /v1/agents/ag1
      Given SQLite agents 內有 ag1 (deleted_at=NULL)
      When DELETE /v1/agents/ag1
      Then 回傳 204
      And SQLite agents[ag1].deleted_at 應為當前時間戳
      And 後續 GET /v1/agents 不應回傳 ag1

  Rule: 後置（狀態）- 排序 Agents 透過 POST /v1/agents/reorder 更新 sort_order

    Example: 重新排序
      Given SQLite agents 有 [ag1, ag2, ag3]，sort_order 分別為 0,1,2
      When POST /v1/agents/reorder 帶 body { order: ["ag3","ag1","ag2"] }
      Then SQLite agents[ag3].sort_order=0, agents[ag1].sort_order=1, agents[ag2].sort_order=2

  Rule: 後置（狀態）- 刪除 Agent 應 cascade 刪除其 sessions 與 agent_skills

    Example: cascade delete
      Given SQLite agents[ag1] 有關聯 sessions [s1, s2] 與 agent_skills [(ag1,sk1)]
      When DELETE /v1/agents/ag1
      Then sessions 表中 s1, s2 應被刪除（cascade）
      And agent_skills 表中 (ag1,sk1) 應被刪除（cascade）
      # 注意：channels.agent_id 是 set null（不刪 channel，只解除關聯）

  # CiC(BDY): plan_model / small_model / allowed_tools / mcps / accessible_paths
  #           的 polymorphic / json 欄位驗證規則未在此 spec 展開。
  # CiC(BDY): 與 channels / scheduled_tasks 的整合（一個 agent 可被多個 channel 觸發）
  #           獨立成 channels / tasks 的 features。
