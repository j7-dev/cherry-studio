# KnowledgeSource（第三方系統 / 外部資源）

知識庫的內容來源，可以是本地檔案、URL、Sitemap、Note、Video（YouTube）等。

## 描述

被 `KnowledgeService` 讀取、切塊、嵌入並寫入 vector store 的外部資料。本身是被動角色（被 ingestion pipeline 拉取），但屬於系統邊界外部，故視為第三方系統。

## 關鍵屬性

- **類型**：`file` | `directory` | `url` | `sitemap` | `note` | `video`
- **取得方式**：
  - file/directory：透過 `File_Select` / `File_Upload` 由使用者選擇
  - url/sitemap：透過 `@cherrystudio/embedjs-loader-web` 抓取
  - note：使用者直接撰寫，無外部來源
  - video：YouTube transcript via `youtubei.js`
- **處理流程**：load → preprocess（OCR / pdf-parse / markdown / xlsx / 等 loader）→ chunk → embed → store

## 主要互動入口

- `src/main/services/KnowledgeService.ts`
- `src/renderer/src/store/knowledge.ts`
- `src/renderer/src/pages/knowledge/`
