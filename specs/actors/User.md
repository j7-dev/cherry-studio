# User（外部使用者）

Cherry Studio 的桌面應用使用者，個人開發者 / 創作者 / 一般 AI 玩家。

## 描述

操作 Cherry Studio Electron 桌面應用的人類使用者。透過 GUI 與 AI Assistant 對話、管理 Provider / Model / Knowledge Base / MCP Server、產出圖片 / 筆記 / 翻譯。

## 關鍵屬性

- **身份**：本地使用者，無雲端帳號（除非綁定 Copilot / CherryIN / Anthropic OAuth）
- **資料儲存**：所有 chat history、settings、files 均存於本地（Dexie IndexedDB + Electron userData）
- **權限**：擁有應用內所有功能完整存取權，無 role-based 限制
- **多窗**：可同時操作 main / mini / selection-toolbar 等多個視窗
- **語言**：透過 `App_SetLanguage` 切換 UI 語系（i18next）

## 主要互動入口

- `pages/home/HomePage.tsx` — 主對話介面
- `pages/settings/SettingsPage.tsx` — 設定中心
- `pages/knowledge/KnowledgePage.tsx` — 知識庫
- `pages/paintings/PaintingsRoutePage.tsx` — 圖片生成
- `pages/notes/NotesPage.tsx` — 筆記
- `pages/translate/TranslatePage.tsx` — 翻譯
- `pages/agents/AgentPage.tsx` — Agents (v2 refactor in progress)

## CiC

- `CiC(GAP)`: 是否有多帳號 / 多裝置 sync 概念？目前架構是單機本地，但 Backup / Nutstore / WebDAV 暗示有跨裝置同步意圖，待用戶確認。
