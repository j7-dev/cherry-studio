@ignore @command
Feature: 管理 Topic（新增/刪除/重新命名）

  使用者在左側 Topics 面板可建立新 topic、刪除既有 topic、重新命名 topic。

  Background:
    Given 系統中有 assistant=a1
    And Dexie topics 表有：
      | id | name           |
      | t1 | 關於 React 19  |

  Rule: 後置（狀態）- 新增 topic 後 Dexie 與 Redux 同步更新

    Example: 新增空白 topic
      Given 使用者選定 a1
      When 使用者點擊 "+ 新增 Topic"
      Then 操作成功
      And Dexie topics 表應新增一筆 messages=[] 的記錄
      And Redux assistants[a1].topics 應包含此新 topic 的 id

  Rule: 前置（狀態）- 刪除 topic 必須先確認

    # CiC(GAP): 確認對話框的精確措辭 / 是否可關閉 / 是否有 undo
    Example: 刪除既有 topic
      Given 使用者選定 a1 且開啟 t1
      When 使用者點擊 t1 的刪除選項
      And 使用者於確認對話框點擊 "確定"
      Then 操作成功
      And Dexie topics 表中 t1 應被移除
      And Redux assistants[a1].topics 不再包含 t1

  Rule: 後置（狀態）- 重新命名 topic 後 Redux assistants[].topics[].name 同步更新

    Example: 重新命名 t1
      Given t1.name = "關於 React 19"
      When 使用者將 t1 重新命名為 "React 19 features"
      Then Redux 中 t1.name 變為 "React 19 features"

  # CiC(BDY): "Pin topic" / 重新排序 topics 等進階互動未列入此 spec，待補。
