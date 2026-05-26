@ignore @command
Feature: 管理 Notes（TipTap 編輯器）

  使用者在 Notes 頁面建立 / 編輯 / 刪除筆記，採 TipTap 3.2 富文本編輯器
  + Yjs collaboration。檔案存於 notesPath（使用者可設定的本地目錄）。

  來源：
    - src/renderer/src/pages/notes/
    - src/renderer/src/store/note.ts
    - IPC: File_ValidateNotesDirectory / File_StartWatcher

  Background:
    Given 使用者已設定 notesPath = "/Users/me/CherryNotes"
    And notesPath 目錄存在且可寫

  Rule: 前置（狀態）- 開啟 Notes 頁面時必須有合法 notesPath

    Example: notesPath 不存在
      Given 使用者設定 notesPath = "/non/existent"
      When 使用者切換到 Notes 頁面
      Then 應顯示警告 "Notes 目錄不存在"
      And 應禁用新增 note 按鈕
      # CiC(GAP): 是否提示使用者重新選擇？UX 細節需確認

  Rule: 後置（狀態）- 新增 note 後在 notesPath 建立對應 .md 檔案

    Example: 新增 note "Reading List"
      When 使用者點擊 "+ 新增 Note"
      And 使用者輸入 title="Reading List"
      Then 應在 notesPath/Reading List.md 建立檔案
      And Notes sidebar 應顯示該 note

  Rule: 後置（狀態）- 編輯 note 後 .md 檔案自動儲存

    Example: 輸入內容並等待自動儲存
      Given 使用者開啟 Reading List 並輸入內容
      When 編輯停止 N ms 後（debounce 觸發）
      Then notesPath/Reading List.md 應寫入最新內容
      # CiC(GAP): debounce 延遲時間？需從 notes/hooks 確認

  Rule: 後置（狀態）- 刪除 note 後從 sidebar 移除並刪除 .md

    Example: 刪除 note
      Given Reading List.md 存在
      When 使用者刪除 Reading List 並確認
      Then notesPath/Reading List.md 應被刪除
      And Notes sidebar 不再顯示該 note

  # CiC(BDY): Yjs collaboration / 多裝置同步行為未在此 spec 展開。
  # CiC(BDY): Notes 與 KnowledgeBase 整合（將 note 加入 KB 作為 source）獨立成 feature。
