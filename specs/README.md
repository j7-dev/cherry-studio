# Cherry Studio — AIBDD Specs（現況快照）

本目錄為 Cherry Studio 的 AIBDD 規格集，**以 `main` 分支現況為快照**產出。

> ⚠️ **重要**：`main` 分支目前處於 **v2 重構 code freeze**（見 [issue #10954](https://github.com/CherryHQ/cherry-studio/issues/10954) 與 [PR #10162](https://github.com/CherryHQ/cherry-studio/pull/10162)）。本 specs 反映現有行為，**不應用作 main 分支的改動 contract**——僅供：
> 1. v2 重構決策參考（哪些 feature 必須保留 / 重做 / 棄用）
> 2. 新功能開發前的脈絡理解
> 3. CI / 整合測試生成的素材

---

## 目錄

```
specs/
├── arguments.yml                 # 專案參數（tech stack / test strategy / paths）
├── README.md                     # 本檔
├── actors/                       # AIBDD Actors（外部使用者 + 第三方系統）
│   ├── User.md
│   ├── LLMProvider.md
│   ├── MCPServer.md
│   ├── KnowledgeSource.md
│   └── BackupTarget.md
├── api/
│   └── api.yml                   # HTTP + IPC 統一 API spec（HTTP 詳見 generated/openapi-spec.json）
├── entity/
│   └── erm.dbml                  # 三層儲存整合 ERM（SQLite + IndexedDB + Redux persist）
├── activities/                   # Mermaid flowchart（user / system interaction）
│   ├── chat-send-message.mmd
│   ├── knowledge-base-lifecycle.mmd
│   ├── mcp-server-lifecycle.mmd
│   ├── agent-session-flow.mmd
│   ├── provider-setup.mmd
│   ├── backup-flow.mmd
│   ├── paintings-generation.mmd
│   ├── api-server-lifecycle.mmd
│   └── assistant-management.mmd
└── features/                     # Gherkin .feature（Rules + Examples）
    ├── chat/
    │   ├── send-message.feature
    │   ├── list-topics.feature
    │   └── manage-topic.feature
    ├── assistant/
    │   └── manage-assistant.feature
    ├── provider/
    │   ├── manage-provider.feature
    │   └── list-models.feature
    ├── knowledge/
    │   ├── manage-knowledge-base.feature
    │   ├── add-knowledge-item.feature
    │   └── search-knowledge-base.feature
    ├── mcp/
    │   ├── manage-mcp-server.feature
    │   └── call-mcp-tool.feature
    ├── agents/
    │   ├── manage-agent.feature
    │   ├── agent-session.feature
    │   └── scheduled-task.feature
    ├── paintings/
    │   └── generate-image.feature
    ├── notes/
    │   └── manage-note.feature
    ├── translate/
    │   └── translate-text.feature
    ├── files/
    │   └── upload-file.feature
    ├── backup/
    │   └── backup-restore.feature
    └── api-server/
        └── manage-api-server.feature
```

---

## Coverage

### 已覆蓋的功能模組

| Domain      | Features 數 | Activity | 備註 |
|-------------|:----------:|:--------:|------|
| chat        | 3          | ✓ | 對話送出、topic 列表 / 管理 |
| assistant   | 1          | ✓ | Assistant CRUD + Preset |
| provider    | 2          | ✓ | Provider 設定 + Model 列表 |
| knowledge   | 3          | ✓ | KB CRUD + items + 搜尋 |
| mcp         | 2          | ✓ | Server 管理 + Tool Call 授權 |
| agents (v2) | 3          | ✓ | Agent / Session / Scheduled Task |
| paintings   | 1          | ✓ | 多 provider 圖片生成 |
| notes       | 1          |   | TipTap 編輯器 + 本地 .md |
| translate   | 1          |   | 翻譯 + 歷史 |
| files       | 1          |   | 檔案上傳 + reference counting |
| backup      | 1          | ✓ | WebDAV / S3 / Nutstore / LocalDir |
| api-server  | 1          | ✓ | HTTP server 生命週期 + 認證 |

### 尚未覆蓋（用戶可決定要不要補）

| 領域 | 對應原始碼 | 為何沒列入 |
|------|----------|----------|
| Selection Toolbar | `src/main/services/SelectionService.ts` + `selectionToolbar.html` | 涉及多視窗 + OS-level hook（`selection-hook` patch），需獨立 spec |
| Code Tools 整合 | `src/main/services/CodeToolsService.ts`（Claude Code / Gemini CLI） | 互動較複雜，需專門 feature |
| Quick Phrases / Shortcuts | `src/renderer/src/store/shortcuts.ts` + `quick_phrases` Dexie 表 | 純設定型，無複雜業務邏輯 |
| OpenClaw | `src/main/services/OpenClawService.ts` | 內部整合工具，業務語意尚不清晰 |
| OAuth flows | Copilot / Anthropic / CherryIN OAuth | 已於 provider-setup.mmd 標記入口，可獨立成 features |
| Memory（Mem0） | `src/renderer/src/store/memory.ts` + `Memory_*` IPC | 待設計 spec |
| Web Search | `src/renderer/src/store/websearch.ts` | 業務簡單但 provider 眾多 |
| Multi-window 細節 | `src/renderer/src/windows/` | mini / trace 視窗的 spec 可獨立補 |
| MinApps | `src/renderer/src/store/minapps.ts` | 內嵌瀏覽器 app 列表 |
| Trace Viewer | `src/main/services/SpanCacheService.ts` | OpenTelemetry trace UI |
| Skills（global） | `Skill_*` IPC | 全域 skills 安裝 / 列表 |

---

## 已知 CiC 待用戶確認清單

下方列出本 specs 中標記為 `CiC(GAP)` / `CiC(BDY)` / `CiC(ASM)` 的關鍵設計決策，**程式碼中無法 100% 推導，需用戶或維護者確認**：

### Activity / Flow 層級

1. **Chat — Stream cancellation 語意**：使用者中斷正在進行的 LLM stream 後，已生成內容是否保留？message status 是 `aborted` 還是回退到 placeholder？（見 `chat-send-message.mmd`）
2. **Chat — Topic 自動命名觸發時機**：`topicNamingModel` 何時觸發？首次回覆完成？N 條訊息後？手動觸發？（見 `chat/list-topics.feature`）
3. **Knowledge — processingStatus 失敗的 retry/cleanup UX**：embedding 失敗時的使用者體驗（自動 retry / 顯示錯誤 / 自動清理）（見 `knowledge/add-knowledge-item.feature`）
4. **Backup — 還原後是否一定 relaunch**：是否有 case 不需 relaunch？（見 `backup/backup-restore.feature`）
5. **Agent — aborted state 儲存位置**：是儲存在 `session_messages.metadata` 還是 `content`？（見 `agents/agent-session.feature`）
6. **MCP — 內建 server 是否禁止刪除**：`mcpSlice.deleteMCPServer` 對 `is_builtin=true` 的實際處理（見 `mcp/manage-mcp-server.feature`）
7. **MCP — Tool permission 是否有「永遠允許」記憶選項**：`toolPermissions` slice 結構需確認（見 `mcp/call-mcp-tool.feature`）

### Data 層級

8. **Topics 是否隨 Assistant 刪除**：刪除 Assistant 時 topics 是否同時刪？（見 `assistant/manage-assistant.feature`）
9. **File hash 演算法**：去重所用 hash（md5 / sha256 / file size+name）（見 `files/upload-file.feature`）
10. **External file 語意**：`File_ReadExternal` / `File_DeleteExternalFile` 是否真的不寫入 Dexie files 表？
11. **v2 後 Assistant 與 Agent 的整合策略**：兩套子系統如何 merge？（影響整個 ERM 演進）

### API 層級

12. **API Server port validation 規則**：實際是否限制 1024-65535？conflict 時 fallback 行為？（見 `api-server/manage-api-server.feature`）
13. **`/:provider/v1/messages` 與 `/v1/messages` 的路由衝突**：當 `:provider == 'v1'` 時 Express 如何處理？（見 `api/api.yml` CiC 註）
14. **IPC payload schema 完整化**：本 specs 的 `api.yml` 只記錄 IPC channel 名稱，精準 payload schema 散落在 `src/preload/` typed wrappers 與 main handler 簽章中——若需嚴格 contract，可後續從 preload typings 反推。

### 業務 / UX 細節

15. **是否有多帳號 / 多裝置 sync 概念**：架構是單機本地，但 Backup / Nutstore / WebDAV 暗示有跨裝置同步意圖（見 `actors/User.md`）
16. **Notes auto-save debounce 時間**：實際 ms 數需從 `notes/hooks` 確認（見 `notes/manage-note.feature`）
17. **Painting failed 時 error 訊息儲存位置**：是否寫入 `painting` 物件？（見 `paintings/generate-image.feature`）

---

## 使用本 Specs

### 走 AIBDD 全流程開發新功能

如果你要在 **`v2` 分支** 開發新功能：
1. 先讀 `arguments.yml` 確認 tech stack 對齊
2. 用 `/zenbu-powers:aibdd-discovery` 從 raw idea 拆出 Phase 01 規格
3. 串接後續 form skills（`aibdd-form-feature-spec` / `aibdd-form-api-spec` / `aibdd-form-entity-spec` / `aibdd-form-activity`）
4. 透過 `/zenbu-powers:planner` 產出工程計畫
5. `/zenbu-powers:tdd-coordinator` 串接 TDD 流程

### 對 main 分支做 hotfix

main 分支處於 code freeze，只接受 **`hotfix/*`** 分支的關鍵 bug 修復：
1. 找到 issue 對應的 .feature
2. 修改 feature 中的 Example 反映 bug 與 expected behavior
3. 走 TDD 修復
4. 修改範圍**不可** 涉及 v2 deprecated header 標記的檔案

---

## 維護指南

- **不要手改** `src/main/apiServer/generated/openapi-spec.json` — 那是 `pnpm generate:openapi` 從 JSDoc swagger 註解產出的
- **不要動** 任何標 `@deprecated Scheduled for removal in v2.0.0` 的檔案做 feature
- v2 完成後，本 specs 需大幅重寫——特別是 Agents 子系統與資料模型整合
- 新增 spec 時，optional 但建議：執行 `/zenbu-powers:aibdd-form-activity` 等 reconciler 模式以連動更新

---

## 參考

- `CLAUDE.md`（repo root）— AI assistant guide
- `AGENTS.md`（repo root）— Cherry team's agent setup
- Cherry Studio repo: https://github.com/CherryHQ/cherry-studio
