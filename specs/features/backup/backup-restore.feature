@ignore @command
Feature: 資料備份與還原

  使用者可將 Cherry 全部資料（settings / topics / messages / files metadata）
  打包備份到本地目錄、WebDAV、Nutstore、S3，或從備份還原。

  來源：
    - src/main/services/BackupManager.ts
    - src/main/services/WebDav.ts / S3Storage.ts / NutstoreService.ts
    - src/renderer/src/pages/settings/DataSettings/
    - IPC: Backup_*

  Background:
    Given 使用者已設定 WebDAV：
      | url                         | username | password |
      | https://dav.example.com     | alice    | ***      |
    And WebDAV 連線測試通過

  Rule: 前置（參數）- 備份到 WebDAV 必須先通過 connection check

    Example: 連線失敗時備份拒絕
      Given WebDAV 連線測試失敗（401）
      When 使用者點擊 "備份到 WebDAV"
      Then 操作失敗，錯誤為"WebDAV 連線失敗，請檢查設定"

  Rule: 後置（狀態）- 備份完成後遠端目錄應有新的 zip 檔

    Example: 備份成功
      When 使用者點擊 "備份到 WebDAV"
      Then 操作成功
      And WebDAV 上應上傳一個 cherry-studio-backup-<timestamp>.zip
      And 該 zip 應包含 settings.json、redux state、Dexie 匯出資料、files 索引

  Rule: 後置（回應）- 列出 WebDAV 備份檔依時間遞減排序

    Example: list 備份檔
      Given WebDAV 上有 3 個備份檔
      When 使用者開啟 "從 WebDAV 還原" 對話框
      Then 應列出 3 筆備份檔，按上傳時間遞減排序

  Rule: 前置（狀態）- 還原前必須確認（會覆蓋現有資料）

    Example: 還原確認流程
      When 使用者選擇某備份檔並點擊 "還原"
      Then 應顯示確認對話框 "這將覆蓋目前所有資料，是否繼續？"
      And 不立即執行還原

    Example: 確認後執行還原
      Given 還原確認對話框顯示
      When 使用者點擊 "確認"
      Then 應下載備份 zip
      And 應重置 Redux store
      And 應匯入備份內容到 Dexie 與 redux-persist
      And 應重新啟動 app (App_RelaunchApp)
      # CiC(GAP): 是否一定 relaunch？或在某些 case 不需要？

  Rule: 後置（狀態）- 進度透過 BackupProgress / RestoreProgress IPC 事件回報

    Example: 進度回報
      When 備份正在進行中
      Then renderer 應持續收到 BackupProgress 事件帶 percent

  # CiC(BDY): S3 / Nutstore / LocalDir / LanTransfer 的各自 auth flow 與
  #           specifics 未在此 Feature 展開，原則與 WebDAV 相同。
