@ignore @command
Feature: 與 Assistant 對話（送出訊息）

  使用者於 Home 頁面選定 Assistant + Topic 後，於 Inputbar 輸入文字（可附加檔案 / 圖片 /
  knowledge base 引用 / mcp tools），按 Send 後 Cherry Studio 將訊息送至選定的 LLM Provider，
  以串流方式接收 assistant 回覆並渲染為 message blocks（text / code / image / tool-call / 等）。

  來源：
    - src/renderer/src/pages/home/Inputbar/* + Chat.tsx + Messages/*
    - src/renderer/src/store/newMessage.ts + messageBlock.ts
    - src/renderer/src/aiCore/ + packages/aiCore/

  Background:
    Given 系統中有以下 assistants：
      | id   | name        | model_id            | prompt          |
      | a1   | DefaultBot  | openai:gpt-4o-mini  | 你是有用的助手  |
    And 系統中有以下 providers：
      | id     | enabled | apiKey |
      | openai | true    | sk-... |
    And 使用者目前處於 assistant=a1 的 topic=t1 對話視圖

  Rule: 前置（狀態）- 使用者必須在 Home 頁面選定 Assistant 才能送出訊息

    Example: 未選定 Assistant 時 Send 按鈕無作用
      Given 使用者尚未選定任何 Assistant
      When 使用者點擊 Send
      Then 不會建立任何訊息

  Rule: 前置（參數）- 訊息內容必須非空（除非附帶非空檔案）

    Example: 空文字 + 無檔案時送出失敗
      Given 使用者於 Inputbar 輸入空字串
      And 使用者未附加任何檔案
      When 使用者點擊 Send
      Then 操作失敗，錯誤為"訊息內容不能為空"

  Rule: 後置（狀態）- 訊息送出後 topics 與 message_blocks 應同步更新

    Example: 送出純文字訊息後資料持久化
      Given 使用者於 Inputbar 輸入 "Hello"
      When 使用者點擊 Send
      Then 操作成功
      And topics[t1].messages 應包含一個 role=user 的新 message
      And topics[t1].messages 應包含一個 role=assistant 的回覆 message
      And message_blocks 應包含上述兩個 message 對應的 block 列

  Rule: 後置（回應）- 接收到的串流回覆應即時渲染為 message blocks

    Example: 串流回應途中可看到逐字增長的 text block
      Given 使用者於 Inputbar 輸入 "說一個笑話"
      When 使用者點擊 Send
      Then 應建立一個 role=assistant 的 placeholder message
      And 該 message 的 text block content 應隨串流增長
      And 串流結束後該 message status 應為 'success'

  Rule: 前置（參數）- 附加檔案時必須先完成上傳到本地 files 池

    # CiC(GAP): 上傳失敗時的 UX 行為（重試 / 跳錯 / 自動取消送出）需用戶確認
    Example: 附加 PDF 後送出
      Given 使用者透過 file:upload 上傳 "doc.pdf"，files 表新增該檔案
      When 使用者點擊 Send 並引用 doc.pdf
      Then 送至 LLM 的 message content 應包含該檔案的引用

  # CiC(BDY): tool calling、mcp invocations、web search、knowledge base 引用、
  #           memory injection 等進階場景未在此 Feature 展開——拆分至獨立 features。

  # CiC(GAP): 取消正在進行的串流（中斷 generation）的 UX 觸發點與後續訊息狀態
  #           （是否標記 cancelled？是否保留已生成內容？）待用戶確認。
