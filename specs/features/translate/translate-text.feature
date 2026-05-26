@ignore @command
Feature: 翻譯文字

  使用者於 Translate 頁面輸入文字，選擇目標語言，透過 translateModel 翻譯，
  並可選擇將翻譯結果存入 translate_history。

  來源：
    - src/renderer/src/pages/translate/
    - src/renderer/src/store/translate.ts + llm.translateModel
    - Dexie: translate_history, translate_languages

  Background:
    Given Redux llm.translateModel = "openai:gpt-4o-mini"
    And Redux llm.providers[openai].apiKey 已設定
    And Dexie translate_history 為空

  Rule: 前置（參數）- 輸入文字必須非空

    Example: 空輸入無動作
      When 使用者輸入空字串並點擊 "翻譯"
      Then 不進行翻譯
      And 不應呼叫 LLM API

  Rule: 後置（狀態）- 成功翻譯後 translateInput / translatedContent 更新

    Example: 翻譯 "Hello" 到中文
      Given 使用者選擇 sourceLanguage="en", targetLanguage="zh-TW"
      When 使用者輸入 "Hello" 並點擊 "翻譯"
      Then 應呼叫 translateModel
      And Redux translate.translateInput 應為 "Hello"
      And Redux translate.translatedContent 應為翻譯結果（如 "你好"）

  Rule: 後置（狀態）- 翻譯完成後寫入 translate_history（若未停用）

    Example: 歷史記錄寫入
      Given 翻譯設定 saveToHistory = true（推測為預設）
      When 翻譯完成
      Then Dexie translate_history 應新增一筆：
        | sourceText | targetText | sourceLanguage | targetLanguage |
        | Hello      | 你好       | en             | zh-TW          |

  Rule: 後置（狀態）- autoCopy=true 時翻譯結果應自動複製到剪貼簿

    Example: autoCopy 開啟
      Given Redux translate.settings.autoCopy = true
      When 翻譯完成
      Then 翻譯結果應寫入系統剪貼簿（透過 App_Copy IPC）

  # CiC(GAP): 自訂語言（translate_languages）的新增 / 移除 UX 行為未在此 spec 展開。
  # CiC(BDY): 翻譯 prompt（TRANSLATE_PROMPT）的客製化能力未列入。
