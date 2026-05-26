@ignore @query
Feature: 列出與切換 Topic（對話會話）

  Topic 是同一 Assistant 下的獨立對話 thread，類似 ChatGPT 的左側 conversation list。
  使用者可建立新 topic、切換既有 topic、刪除 topic、重新命名、固定（pin）。

  來源：
    - src/renderer/src/pages/home/Tabs (左側 sidebar 切換 Assistants vs Topics)
    - src/renderer/src/hooks/useTopic.ts
    - Dexie store: topics
    - Redux slice: assistants[].topics[]

  Background:
    Given 系統中有以下 assistants：
      | id | name        |
      | a1 | DefaultBot  |
    And Dexie topics 表有以下記錄：
      | id | messages_count | belongs_to |
      | t1 | 3              | a1         |
      | t2 | 5              | a1         |
      | t3 | 0              | a1         |

  Rule: 後置（回應）- 列表應依照 Assistant 內既有排序顯示所有 topic

    Example: 切換到 a1 時列出 t1, t2, t3
      Given 使用者目前選定 assistant=a1
      When 使用者開啟 Topics 面板
      Then 查詢結果應包含：
        | id |
        | t1 |
        | t2 |
        | t3 |

  Rule: 後置（狀態）- 切換 topic 後 Chat 視圖應載入該 topic 的 messages

    Example: 從 t1 切換到 t2
      Given 使用者目前在 t1
      When 使用者點擊 t2
      Then activeTopic 變為 t2
      And Chat 視圖應顯示 t2 的 5 則 messages

  # CiC(GAP): 自動 topic naming（topicNamingModel）的觸發時機（首次回覆完成？
  #           N 條訊息後？手動觸發？）需從 src/renderer/src/services/AssistantService.ts
  #           或 hooks/useTopic.ts 進一步追蹤；本 spec 暫不展開。
