@ignore @command
Feature: 新增 Knowledge Item（檔案 / URL / Sitemap / Note / Video）

  使用者可將以下類型內容加入 KnowledgeBase：
    file, directory, url, sitemap, note, video

  各類型由不同 embedjs loader 處理：
    - file/directory → embedjs-loader (pdf / markdown / csv / xlsx / msoffice / image OCR)
    - url → embedjs-loader-web
    - sitemap → embedjs-loader-sitemap
    - note → 手動輸入文字
    - video → youtubei.js 抓 transcript 後 embedjs-loader-markdown

  Background:
    Given 系統中有 knowledge base：
      | id  | name | dimensions |
      | kb1 | myKB | 1536       |
    And kb1.items 目前為空陣列

  Rule: 前置（參數）- url 類型必須是合法 URL

    Example: 非法 URL 拒絕
      Given 使用者選擇 type=url
      When 使用者輸入 "not-a-url"
      Then 操作失敗，錯誤為"請輸入合法 URL"

  Rule: 後置（狀態）- 加入 file 類型後 KB items 應更新，且檔案複製進 Cherry 檔案池

    Example: 加入 PDF
      Given 使用者選擇 type=file
      When 使用者選擇 "research.pdf"（10MB）
      Then 操作成功
      And kb1.items 應新增一筆 type=file 的記錄
      And IPC File_Upload 應被呼叫，PDF 應複製進 files 表
      And processingStatus 應為 'pending' 待 embedding 完成

  Rule: 後置（狀態）- 加入 url 類型不會重複（同 baseId 內）

    Example: 加入已存在的 URL
      Given kb1.items 已包含 type=url content="https://example.com"
      When 使用者再次新增 type=url content="https://example.com"
      Then kb1.items 仍只有一筆該 URL 記錄

  Rule: 後置（狀態）- note 類型不檢查重複，每次都加入新記錄

    Example: 重複加入相同 note
      Given kb1.items 已包含 type=note content="重要備註"
      When 使用者再次新增 type=note content="重要備註"
      Then kb1.items 應有兩筆 type=note content="重要備註" 的記錄

  Rule: 後置（狀態）- 加入後 embedjs processing 完成 processingStatus 更新

    Example: PDF embedding 完成
      Given kb1 內有一個 file item 的 processingStatus='processing'
      When KnowledgeService 完成 embedding 並回報成功
      Then 該 item.processingStatus 應變為 'completed'

  # CiC(GAP): processingStatus 失敗時的 UX（retry / 顯示錯誤 / 自動清理）需確認。
  # CiC(BDY): preprocess provider（OCR / 圖像辨識）的選擇邏輯未在此 Feature 展開。
