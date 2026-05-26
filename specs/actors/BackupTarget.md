# BackupTarget（第三方系統）

備份資料的儲存目的地。

## 描述

Cherry Studio 將使用者的 settings / topics / messages 等資料打包後上傳至遠端或本地目錄，作為災難復原與跨裝置同步用途。

## 類型

| 類型 | 備註 |
|------|------|
| WebDAV | 通用 WebDAV server（Nextcloud、Owncloud 等） |
| Nutstore | 堅果雲（內建 SSO 流程） |
| S3 | AWS S3 相容物件儲存 |
| LocalDir | 本地檔案系統目錄 |
| LanTransfer | 區網內裝置直接傳輸（bonjour 探索） |

## 關鍵屬性

- **認證**：每種 target 有不同認證方式（WebDAV: basic auth / Nutstore: SSO token / S3: access key + secret）
- **內容格式**：zip 壓縮的 backup bundle
- **操作**：backup / restore / list / delete

## 主要互動入口

- `src/main/services/BackupManager.ts`
- `src/main/services/WebDav.ts` / `S3Storage.ts` / `NutstoreService.ts` / `LocalTransferService.ts`
- `packages/shared/IpcChannel.ts` — `Backup_*` channels
- `src/renderer/src/pages/settings/DataSettings/`
