# MCPServer（第三方系統）

外部的 Model Context Protocol Server，透過 stdio / SSE / HTTP 提供 tools / prompts / resources 給 LLM 使用。

## 描述

依循 MCP 規範實作的外部服務，可由 LLM 透過 tool calling 機制驅動。Cherry Studio 透過 `@modelcontextprotocol/sdk` 連線並 broker tool calls。

## 關鍵屬性

- **傳輸**：stdio（子程序）、SSE、Streamable HTTP、in-memory（builtin）
- **生命週期**：啟動（spawn / connect）→ 列出 tools / prompts / resources → 接收 call → 回傳結果 → 關閉
- **管理**：透過 `MCPService` 註冊、啟停、健康檢查、抓 logs
- **權限**：tool 呼叫需通過 `toolPermissions` slice 的使用者授權流程

## 內建 MCP Server

- filesystem（檔案系統存取，含 manual approval：write/edit/delete）
- 其他 builtin 見 `BuiltinMCPServerNames`

## 主要互動入口

- `src/main/services/MCPService.ts` — 主要服務
- `src/main/services/mcp/` — 子目錄含 transports / handlers
- `packages/shared/IpcChannel.ts` — `Mcp_*` channels
- `src/main/apiServer/routes/mcp.ts` — HTTP MCP proxy
