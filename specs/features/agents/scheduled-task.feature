@ignore @command
Feature: 排程任務（Scheduled Task）

  使用者可為 Agent 設定排程任務，定時觸發 agent 執行某 prompt。
  支援三種排程：cron expression、interval（毫秒）、once（ISO timestamp）。

  來源：
    - src/main/services/agents/database/schema/tasks.schema.ts
    - src/main/apiServer/routes/tasks.ts
    - src/renderer/src/pages/settings/TasksSettings.tsx

  Background:
    Given SQLite agents 內有 ag1 (name="MyAgent")
    And SQLite scheduled_tasks 為空

  Rule: 前置（參數）- 建立 task 必須提供 schedule_type + schedule_value

    Example: 缺 schedule_value
      When POST /v1/tasks 帶 body { agent_id: "ag1", prompt: "...", schedule_type: "cron" }
      Then 操作失敗，回傳 400

  Rule: 前置（參數）- schedule_type=cron 時 schedule_value 必須是合法 cron expression

    Example: 非法 cron
      When POST /v1/tasks 帶 body { ..., schedule_type: "cron", schedule_value: "not-a-cron" }
      Then 操作失敗，回傳 400，錯誤為"Invalid cron expression"

  Rule: 後置（狀態）- 建立 task 後 SQLite scheduled_tasks 新增記錄並計算 next_run

    Example: 建立每小時觸發的 task
      When POST /v1/tasks 帶 body：
        | agent_id | name         | prompt       | schedule_type | schedule_value | timeout_minutes |
        | ag1      | hourly-check | 回報系統狀態 | cron          | 0 * * * *      | 5               |
      Then 回傳 201
      And SQLite scheduled_tasks 應新增該記錄
      And next_run 應為下一個整點時間戳

  Rule: 後置（狀態）- 暫停 task 後 status='paused'，next_run 清空

    Example: 暫停 task
      Given SQLite scheduled_tasks 內有 task t1 (status="active")
      When PATCH /v1/tasks/t1 帶 body { status: "paused" }
      Then SQLite scheduled_tasks[t1].status 應為 'paused'
      And t1.next_run 應為 null

  Rule: 後置（狀態）- task 執行完成後 task_run_logs 新增記錄

    Example: 成功執行一次
      Given SQLite scheduled_tasks 內有 t1
      When 排程器觸發 t1
      And agent 在 5 分鐘內完成
      Then task_run_logs 應新增一筆 status='success'，duration_ms=實際耗時
      And SQLite scheduled_tasks[t1].last_run 應更新為當前時間戳

  Rule: 後置（狀態）- task 超過 timeout_minutes 應記錄 error

    Example: 執行超時
      Given t1.timeout_minutes = 1
      When 排程器觸發 t1
      And agent 執行超過 1 分鐘未完成
      Then agent 應被中斷
      And task_run_logs 應新增一筆 status='error', error="Timeout"

  # CiC(BDY): schedule_type=once 任務執行完是否自動 status='completed'？
  #           需確認 tasks service 的 lifecycle handling。
