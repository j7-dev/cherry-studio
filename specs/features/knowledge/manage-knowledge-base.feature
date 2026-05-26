@ignore @command
Feature: 管理 Knowledge Base（建立 / 刪除 / 重命名）

  Knowledge Base 是 RAG 知識庫，由 @cherrystudio/embedjs 驅動，
  vector store 為 libsql，embedding 由使用者選定的 model 完成。

  來源：
    - src/main/services/KnowledgeService.ts
    - src/renderer/src/store/knowledge.ts
    - src/renderer/src/pages/knowledge/
    - IPC: KnowledgeBase_Create / KnowledgeBase_Delete / KnowledgeBase_Reset

  Background:
    Given 系統中有以下 embedding models：
      | id                              | provider | dimensions |
      | openai:text-embedding-3-small   | openai   | 1536       |
    And Redux knowledge.bases 目前為空陣列

  Rule: 前置（參數）- 建立 KnowledgeBase 必須指定名稱與 embedding model

    Example: 缺少 embedding model 時失敗
      Given 使用者開啟 "新增 KB" 表單
      When 使用者僅輸入 name="myKB"
      Then 操作失敗，錯誤為"請選擇 Embedding Model"

  Rule: 後置（狀態）- 建立 KnowledgeBase 後 Redux 與 embedjs vector store 同時建立

    Example: 建立 myKB
      Given 使用者於 "新增 KB" 表單輸入：
        | name | model_id                          |
        | myKB | openai:text-embedding-3-small     |
      When 使用者送出
      Then 操作成功
      And Redux knowledge.bases 應包含 myKB（dimensions=1536）
      And IPC KnowledgeBase_Create 應被呼叫，main process 應初始化 libsql vector store

  Rule: 後置（狀態）- 刪除 KnowledgeBase 同時清理 vector store 與相關 files

    Example: 刪除 myKB
      Given myKB 內有 3 個 file items
      When 使用者刪除 myKB 並確認
      Then 操作成功
      And Redux knowledge.bases 不再包含 myKB
      And IPC KnowledgeBase_Delete 應被呼叫
      And FileManager.deleteFiles 應被呼叫處理 3 個 file 引用

  Rule: 後置（狀態）- 重新命名 KnowledgeBase 後 updated_at 更新

    Example: 重新命名 myKB → researchKB
      When 使用者將 myKB 重新命名為 researchKB
      Then Redux knowledge.bases[myKB].name 變為 "researchKB"
      And updated_at 應為當前時間戳

  # CiC(BDY): rerank model 設定、chunk_size / chunk_overlap / threshold 等
  #           進階設定的 UX 與 validation 邊界未在此 Feature 展開。
