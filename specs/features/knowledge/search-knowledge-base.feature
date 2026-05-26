@ignore @query
Feature: 搜尋 Knowledge Base（語意檢索）

  使用者在 Chat 中可引用 KB，提問時 Cherry 先做 vector similarity search
  （可選 rerank），把 top-K 結果作為 context 注入 LLM prompt。
  也提供獨立的 HTTP API（POST /v1/knowledge-bases/search）。

  來源：
    - src/main/services/KnowledgeService.ts
    - src/main/apiServer/routes/knowledge/
    - IPC: KnowledgeBase_Search / KnowledgeBase_Rerank

  Background:
    Given 系統中有 knowledge base：
      | id  | name | dimensions | threshold | rerank_threshold |
      | kb1 | docs | 1536       | 0.7       | 0.6              |
    And kb1 內有以下 embedded items：
      | item_id | content_snippet              |
      | i1      | React Hooks 使用原則         |
      | i2      | Next.js 路由系統             |
      | i3      | TypeScript 泛型              |

  Rule: 前置（參數）- 查詢字串非空

    Example: 空查詢拒絕
      When 使用者送出 KnowledgeBase_Search 帶 query=""
      Then 操作失敗，錯誤為"查詢內容不能為空"

  Rule: 後置（回應）- 回傳結果按 similarity score 降序排列

    Example: 查詢 "React hooks"
      When 使用者送出 KnowledgeBase_Search 帶 query="React hooks", baseId=kb1
      Then 操作成功
      And 查詢結果應包含 i1（score 應 >= threshold 0.7）
      And 結果排序按 score 降序

  Rule: 後置（回應）- threshold 過濾低分結果

    Example: 無高分匹配
      When 使用者送出 query="量子計算" 對 kb1
      Then 查詢結果應為空陣列（所有 item 分數均 < 0.7）

  Rule: 後置（回應）- 啟用 rerank 後二次排序

    Example: rerank 開啟時
      Given kb1.rerank_model_id 已設定
      When 使用者送出 query="React hooks"
      Then 第一輪 vector search 取 top-N
      And 第二輪 rerank 重新排序並過濾 rerank_threshold=0.6

  # CiC(BDY): rerank 失敗時是否回退到 vector search？未在此 spec 規範。
