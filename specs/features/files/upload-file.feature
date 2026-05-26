@ignore @command
Feature: 上傳檔案到 Cherry 檔案池

  使用者上傳本機檔案，Cherry 將其複製到 userData/Data/Files/，於 Dexie files 表
  新增一筆 FileMetadata，並維護 count（被多少 message / topic / KB item 引用）。

  來源：
    - src/main/services/FileStorage.ts
    - src/main/services/FileSystemService.ts
    - src/renderer/src/services/FileManager.ts
    - Dexie: files
    - IPC: File_Upload / File_Get / File_Delete

  Background:
    Given Dexie files 表為空
    And 使用者本機有檔案 "report.pdf" (5MB)

  Rule: 前置（參數）- 來源檔案必須存在

    Example: 不存在的檔案
      When IPC File_Upload 呼叫帶 path="/non/existent.pdf"
      Then 操作失敗，錯誤為"檔案不存在"

  Rule: 後置（狀態）- 上傳成功後 Dexie files 應新增記錄且檔案複製到內部池

    Example: 上傳 report.pdf
      When 使用者上傳 "report.pdf"
      Then 操作成功
      And userData/Data/Files/<hash>.pdf 應存在
      And Dexie files 應新增一筆：
        | name       | origin_name | size    | ext  | count |
        | <hash>.pdf | report.pdf  | 5242880 | .pdf | 0     |

  Rule: 後置（狀態）- 同一檔案重複上傳應透過 hash 去重，count 增加

    Example: 重複上傳
      Given Dexie files 已有 report.pdf (id=<hash>, count=1)
      When 使用者再次上傳同一檔案
      Then Dexie files 不應新增新記錄
      And 該 file 的 count 應變為 2

  Rule: 後置（狀態）- 刪除時 count 減 1，count=0 時才真正刪除實體檔案

    Example: count 還 > 0 時不刪實體
      Given Dexie files 中 report.pdf count=2
      When IPC File_Delete 呼叫
      Then files[report.pdf].count 應變為 1
      And userData/Data/Files/<hash>.pdf 應仍存在

    Example: count=0 時刪除實體
      Given Dexie files 中 report.pdf count=1
      When IPC File_Delete 呼叫
      Then files[report.pdf] 記錄應被刪除
      And userData/Data/Files/<hash>.pdf 應被刪除

  # CiC(GAP): 真實 hash 演算法（md5 / sha256 / file size+name）需從 FileStorage 確認。
  # CiC(BDY): External file（File_ReadExternal / File_DeleteExternalFile）的
  #           語意（不複製進池、直接讀外部路徑）未在此 Feature 展開。
