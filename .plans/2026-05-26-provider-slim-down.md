# 實作計劃：Provider 設定頁面瘦身（保留 9 個 Provider）

> **產出時間**：2026-05-26
> **規劃者**：planner agent（Opus 4.7 1M）
> **分支**：`j7`（用戶 dev branch，非 main freeze）
> **下一步交接**：`@zenbu-powers:tdd-coordinator`

---

## 概述

將 Cherry Studio「設定 > 模型提供者」頁面從現有 65 個 system provider 縮減至 9 個。採取「**runtime 裁切 + 軟刪資料**」策略：保留 `SystemProviderIdSchema` enum 不動（避免破壞 25 個檔案 128 處的 switch case），僅清空 `SYSTEM_PROVIDERS_CONFIG` 至 9 條目，並透過 redux-persist migration 208 將既有用戶資料「軟刪」至備份欄位。Ollama 成為新預設。

## 需求重述

- 「設定 > 模型提供者」頁面只顯示 9 個 provider：`ollama`（預設）、`anthropic`、`openai`、`gemini`、`copilot`、`github`、`azure-openai`、`grok`、`nvidia`
- 移除所有其他 provider 的初始 Redux state、`SYSTEM_PROVIDERS_CONFIG` 條目、`PROVIDER_URLS` 條目、`PROVIDER_LOGO_MAP` 條目、UI menu、i18n keys、provider-專屬 OAuth flow、provider-專屬 settings panel
- 既有用戶資料：軟刪到 `state.llm._deprecatedProviders` 備份欄位，UI 完全不渲染
- Ollama 取代 CherryIN/CherryAI 成為預設模型來源（onboarding、defaultModel/quickModel/translateModel）
- `pnpm build:check` 必須 pass、設定頁面只顯示 9 個 provider、無殘留 i18n key、既有用戶啟動不 crash

## 範圍模式：REDUCTION → HOLD SCOPE 混合

- 影響檔案數 ~55 個 → 觸發 REDUCTION 思路（拆 5 個獨立可交付階段）
- 但每個檔案內的改動屬於精確替換（HOLD SCOPE），不擴張到 Code Tools 整改、不做 v2 重構

## 限制條件（明確 OUT OF SCOPE）

1. **不修改 Code Tools 頁面**（`src/renderer/src/pages/code/`）：其硬編碼的 `GEMINI_SUPPORTED_PROVIDERS`、`OPENAI_CODEX_SUPPORTED_PROVIDERS`、Claude Code SDK endpoint map 保持原樣。runtime 若用戶找不到對應 provider，由其原本的 graceful fallback 處理（依 Q2=A）。
2. **不縮窄 `SystemProviderIdSchema` enum**（依 Q3=B）：保留全 65 個 enum 條目以維持 type 層相容性與 `migrate.ts` 對歷史 id 的引用。
3. **不刪除 `packages/ai-sdk-provider/` 目錄**（依 Q5=B）：僅從 `packages/aiCore/src/core/providers/core/initialization.ts` 的 `coreExtensions` 移除 `CherryInExtension` 註冊；package 物理檔案保留為「unused」狀態。
4. **不刪除 `cherryai` 隱形免費試用 provider 的「概念」**（保留 `CHERRYAI_PROVIDER` 常數定義）但 default model 從 `qwenModel`（指向 `cherryai`）改為指向 `ollama` 預設 placeholder，避免破壞 `hasApiKey('cherryai') === true` 的 trial 邏輯。
5. **不動主程序 `AnthropicService`、`CopilotService`、`AppUpdater` 等保留 provider 的 main process 服務**。
6. **不重寫整個 onboarding**（依 Q1=B）：僅移除 CherryIN OAuth CTA，改為直接開 ProviderPopup。
7. **不執行任何 build、test、format**——這由下游 tdd-coordinator 負責。
8. **不更新 specs/**：specs（`provider-setup.mmd`、`manage-provider.feature` 等）描述 upstream 行為，本 fork 的偏離由 CLAUDE.md 加 fork section 記錄（依 Q6=B），specs 暫不同步。

---

## 已知風險（來自研究）

| # | 風險 | 緩解措施 |
|---|---|---|
| R1 | `llm.ts` 標 `@deprecated Scheduled for removal in v2.0.0`，upstream BLOCKED for feature changes，但本任務刪 provider 條目 = 資料變更非 schema 變更，仍需動到 `initialState.providers` | Q6=B 在 `CLAUDE.md` 加「j7 fork 偏離說明」，標明此分支的 provider slim-down 為 fork-only 變更；未來 rebase 時用 `git rerere` 處理衝突 |
| R2 | `SystemProviderIds.xxx` 在 6+ aiCore 檔案（`reasoning.ts`、`options.ts`、`listModels.ts`、`parameterBuilder.ts`、`websearch.ts` 等）有大量 switch case；刪 enum 條目會直接編譯失敗 | Q3=B 完整保留 enum；只清空 `SYSTEM_PROVIDERS_CONFIG` 與 UI 引用 |
| R3 | 既有用戶可能已在被刪 provider 設好 apiKey 與自訂模型；硬刪會引發投訴 | Q4=B 軟刪到 `state.llm._deprecatedProviders` 備份欄位，UI 不渲染但資料可救回 |
| R4 | redux-persist `version: 207`，下個 migration `'208'` 必須處理 provider 過濾；過去 migration（如 `'64'`、`'66'`、`'140'`）已有 `state.llm.providers.filter` 先例 | 沿用既有 migration pattern，但改為「filter + 備份到 `_deprecatedProviders`」而非直接刪除 |
| R5 | `defaultModel: qwenModel`（指向 `cherryai`）若 cherryai 被引用 / 顯示，可能讓 `hasApiKey('cherryai') === true` 邏輯失效 | 保留 `CHERRYAI_PROVIDER` 常數與 ApiService 的 `hasApiKey('cherryai') === true` 判定；改 `SYSTEM_MODELS.defaultModel[]` 全部指向 `ollama` 預設 placeholder model |
| R6 | i18n: 65 個 provider names 散布 3 主 locale + 10 auto-translated locale；刪 key 後 `pnpm i18n:check` 會出錯 | 只刪 source locale（en-us、zh-cn、zh-tw）的 `provider.<id>` key；其他 locale 由 `pnpm i18n:sync` 自動清理 |
| R7 | `coreExtensions` 中 `CherryInExtension` 若被 dynamic provider id resolution 引用，移除可能讓 type system 失去 `cherryin` literal | Q5=B 只從 `coreExtensions` 陣列移除，保留檔案內定義；type system 從 array 推導，會自動縮窄 |
| R8 | Onboarding `WelcomePage` 完全圍繞 CherryIN 設計；簡化後需確保 fallback 路徑可用 | Q1=B 直接開 ProviderPopup；保留現有的「Select Provider → 設定 Ollama / 其他」流程 |
| R9 | `FreeTrialModelTag` 顯示 `cherryin` 為 free trial CTA（`prioritizedProviderIds={['cherryin']}`），用戶點擊後跳轉 `/settings/provider?id=cherryin` 會 404 | 改成 condition `if (model.provider !== 'cherryai') return null` 後**整個元件提早 return null**（因為 cherryai 不再有 trial CTA target），或刪除整個 `<FreeTrialModelTag>` 渲染 |
| R10 | Code Tools 頁面（Q2=A 排除在外）若 runtime 找不到 cherryin/aihubmix/deepseek 等 provider，可能 throw | Code Tools 自有 try/catch；如未 catch，加 silent log（不在本計劃範圍但需驗證） |

---

## 架構變更（檔案影響清單）

### A. 修改類（21 檔案）

| # | 檔案路徑 | 改動類型 | 改動摘要 |
|---|---|---|---|
| 1 | `src/renderer/src/config/providers.ts` | 縮減 | `SYSTEM_PROVIDERS_CONFIG` 從 65 條保留 9 條；`PROVIDER_URLS` 同步縮減；`PROVIDER_LOGO_MAP` 同步縮減；移除 56 個 logo import |
| 2 | `src/renderer/src/config/models/default.ts` | 改值 | `SYSTEM_MODELS.defaultModel[]` 4 項全部從 `qwenModel`（cherryai）改為 ollama placeholder model；保留 `qwenModel` 常數（被 `CHERRYAI_PROVIDER` 引用） |
| 3 | `src/renderer/src/store/migrate.ts` | 新增 | append `'208'` migration：filter `state.llm.providers` 只留 9 個 KEEP_LIST、其餘搬到 `state.llm._deprecatedProviders`；若 `defaultModel/quickModel/translateModel` 指向被刪 provider，重設為 ollama placeholder |
| 4 | `src/renderer/src/store/llm.ts` | 改值 | `initialState.providers` 仍由 `SYSTEM_PROVIDERS` derive（已縮減後自動為 9 個）；`defaultModel/quickModel/translateModel` 已由 default.ts 改動傳導；新增 `_deprecatedProviders?: Provider[]` 欄位至 `LlmState`；保留 `setCherryInTokens/clearCherryInTokens` reducer（標 deprecated 註解但不刪，避免 breaking change） |
| 5 | `src/renderer/src/store/index.ts` | 改值 | `persistConfig.version: 207 → 208` |
| 6 | `src/renderer/src/pages/settings/ProviderSettings/ProviderSetting.tsx` | 縮減 | 移除 import `CherryINOAuth`、`CherryINSettings`、`DMXAPISettings`、`OVMSSettings`、`LMStudioSettings`、`AwsBedrockSettings`、`VertexAISettings`、`GPUStackSettings`；移除對應 conditional render；縮減 `ANTHROPIC_COMPATIBLE_PROVIDER_IDS` array 只留 keep list 內的 |
| 7 | `src/renderer/src/pages/settings/ProviderSettings/ProviderList.tsx` | 縮減 | 移除 OVMS isSupported 檢查（ovms 已不存在）；保留 isSystemProvider fallback（讓持久化舊資料若殘留也不 crash） |
| 8 | `src/renderer/src/pages/settings/ProviderSettings/ProviderOAuth.tsx` | 縮減 | 此元件渲染 302ai/silicon/aihubmix/ppio/tokenflux/aionly 的 OAuth；6 個 provider 都被刪 → **整個檔案刪除**（移至刪除類） |
| 9 | `src/renderer/src/services/ProviderService.ts` | 縮減 | `isProviderSupportAuth`、`isProviderSupportCharge` 兩函式清空陣列（或刪函式但留 stub 回 false） |
| 10 | `src/renderer/src/utils/oauth.ts` | 縮減 | 移除 `oauthWithSiliconFlow`、`oauthWithAihubmix`、`oauthWithPPIO`、`oauthWithTokenflux`、`oauthWith302ai`、`oauthWithAionly`、`oauthWithCherryIn`、`providerCharge`、`providerBills`；保留檔案（其他無關 oauth 流程） |
| 11 | `src/renderer/src/utils/provider.ts` | 縮減 | `getClaudeSupportedProviders`、`isOpenAICompatibleProvider`、`isNewApiProvider`、`isSupportArrayContentProvider`、`isSupportAnthropicPromptCacheProvider` 等：保留實作但移除引用到被刪 provider 的硬編碼條目；`isAnthropicSupportedProvider` 保留 |
| 12 | `src/renderer/src/pages/onboarding/components/WelcomePage.tsx` | 改寫 | 移除 CherryIN OAuth button、移除 `oauthWithCherryIn` import；welcome 頁只保留「Select Provider」CTA → 直接 `ProviderPopup.show()`；移除 `setCherryInLoggedIn` prop |
| 13 | `src/renderer/src/pages/onboarding/OnboardingPage.tsx` | 改寫 | 移除 `cherryInLoggedIn` state；簡化 WelcomePage props；SelectModelPage 接收 `cherryInLoggedIn={false}` 常數（或同步改 SelectModelPage 移除 prop） |
| 14 | `src/renderer/src/pages/onboarding/components/SelectModelPage.tsx` | 縮減 | 移除 `cherryInLoggedIn` prop 與 `{!cherryInLoggedIn && ...}` 分支 |
| 15 | `src/renderer/src/components/FreeTrialModelTag.tsx` | 縮減 | `providerId = 'cherryin'` 兩處改為提早 `return null`；保留元件 export（被 SelectModelPopup 多處引用）但本質失效 |
| 16 | `src/renderer/src/components/Popups/SelectModelPopup/agent-model-popup.tsx` | 縮減 | `prioritizedProviderIds={['cherryin']}` → `prioritizedProviderIds={['ollama']}` 或 `[]` |
| 17 | `packages/aiCore/src/core/providers/core/initialization.ts` | 縮減 | `coreExtensions` array 移除 `CherryInExtension`、`DeepSeekExtension`、`OpenRouterExtension`；保留 `OpenAIExtension`、`AnthropicExtension`、`AzureExtension`、`GoogleExtension`、`XaiExtension`、`OpenAICompatibleExtension`；可選擇連 `CherryInExtension` 變數定義一併移除（會少 dead code） |
| 18 | `src/renderer/src/aiCore/provider/extensions/index.ts` | 縮減 | `extensions` array 移除 `GoogleVertexAnthropicExtension`、`BedrockExtension`、`PerplexityExtension`、`MistralExtension`、`HuggingFaceExtension`、`GatewayExtension`、`CerebrasExtension`、`AiHubMixExtension`、`NewApiExtension`、`VoyageExtension`、`TogetherAIExtension`、`GroqExtension`；保留 `OllamaExtension`、`GitHubCopilotExtension`、`GoogleVertexExtension`（要嗎？vertex 沒在 keep list → 也刪） |
| 19 | `packages/shared/config/providers.ts` | 縮減 | `CLAUDE_OFFICIAL_SUPPORTED_PROVIDERS`、`CLAUDE_SUPPORTED_PROVIDERS` 清空（或縮成空陣列）；`SILICON_ANTHROPIC_COMPATIBLE_MODELS` 與 `isSiliconAnthropicCompatibleModel` 移除（silicon 已不存在）；同步檢查所有 export 是否仍被引用 |
| 20 | `src/renderer/src/i18n/locales/en-us.json` | 縮減 | `provider.{id}` 區塊只保留 9 個 key + 通用無關鍵 alias（`o3`、`zhinao`、`gitee-ai`、`qwenlm` 等歷史殘留 key 一併清掉，但不動其他 namespace）；同步移除 `settings.provider.anthropic.*`（保留）、移除 `cherryin.*`、`oauth.login_cherryin`、`onboarding.welcome.connected`、`onboarding.welcome.login_cherryin`、`onboarding.welcome.subtitle` 中提到 CherryIN 的字串、`settings.code.provider.{cherryin,...}` 等 |
| 21 | `src/renderer/src/i18n/locales/zh-cn.json` | 縮減 | 同 en-us.json 相同 keys |
| 22 | `src/renderer/src/i18n/locales/zh-tw.json` | 縮減 | 同 en-us.json 相同 keys |
| 23 | `CLAUDE.md` | 新增 section | 在 `## Important Notes` 區塊新增 `### j7 Fork: Provider Slim-down (2026-05)` 子段，列出保留的 9 個 provider、軟刪策略、未來 rebase 注意事項 |

### B. 刪除類（13 檔案 + 1 main service）

| # | 檔案路徑 | 刪除原因 |
|---|---|---|
| 24 | `src/renderer/src/pages/settings/ProviderSettings/CherryINOAuth.tsx` | CherryIN 移除 |
| 25 | `src/renderer/src/pages/settings/ProviderSettings/CherryINSettings.tsx` | CherryIN 移除 |
| 26 | `src/renderer/src/pages/settings/ProviderSettings/DMXAPISettings.tsx` | DMXAPI 移除 |
| 27 | `src/renderer/src/pages/settings/ProviderSettings/OVMSSettings.tsx` | OVMS 移除 |
| 28 | `src/renderer/src/pages/settings/ProviderSettings/LMStudioSettings.tsx` | LMStudio 移除 |
| 29 | `src/renderer/src/pages/settings/ProviderSettings/AwsBedrockSettings.tsx` | AWS Bedrock 移除 |
| 30 | `src/renderer/src/pages/settings/ProviderSettings/VertexAISettings.tsx` | Vertex AI 移除 |
| 31 | `src/renderer/src/pages/settings/ProviderSettings/__tests__/VertexAISettings.test.tsx` | 對應測試 |
| 32 | `src/renderer/src/pages/settings/ProviderSettings/GPUStackSettings.tsx` | GPUStack 移除 |
| 33 | `src/renderer/src/pages/settings/ProviderSettings/ProviderOAuth.tsx` | 6 個 OAuth provider 全被刪 |
| 34 | `src/main/services/CherryINOAuthService.ts` | CherryIN OAuth 主程序 service |
| 35 | `src/main/services/VertexAIService.ts` | Vertex AI 主程序 service（**注意**：被 `OpenClawService.ts` import；先做 dependency check） |
| 36 | `src/renderer/src/hooks/useAwsBedrock.ts`（若存在） | AwsBedrock setters in llm.ts 仍會被引用，僅 hook 刪除 |
| 37 | `src/renderer/src/hooks/useVertexAI.ts`（若存在） | 同上 |

> ⚠️ **VertexAIService.ts** 被 `OpenClawService.ts` import，**不能刪**。退回方案：保留 service 但移除 IPC 註冊 → 等同 dead code。最終決定：**保留所有 main process service 檔案**，僅刪 renderer 端的 settings panel；main service 在無 UI 觸發下不會被執行。

### 修正版 B 區（最終刪除清單，共 10 檔案）

| # | 檔案路徑 | 刪除原因 |
|---|---|---|
| 24 | `src/renderer/src/pages/settings/ProviderSettings/CherryINOAuth.tsx` | CherryIN UI |
| 25 | `src/renderer/src/pages/settings/ProviderSettings/CherryINSettings.tsx` | CherryIN UI |
| 26 | `src/renderer/src/pages/settings/ProviderSettings/DMXAPISettings.tsx` | DMXAPI UI |
| 27 | `src/renderer/src/pages/settings/ProviderSettings/OVMSSettings.tsx` | OVMS UI |
| 28 | `src/renderer/src/pages/settings/ProviderSettings/LMStudioSettings.tsx` | LMStudio UI |
| 29 | `src/renderer/src/pages/settings/ProviderSettings/AwsBedrockSettings.tsx` | AwsBedrock UI |
| 30 | `src/renderer/src/pages/settings/ProviderSettings/VertexAISettings.tsx` | VertexAI UI |
| 31 | `src/renderer/src/pages/settings/ProviderSettings/__tests__/VertexAISettings.test.tsx` | 對應測試 |
| 32 | `src/renderer/src/pages/settings/ProviderSettings/GPUStackSettings.tsx` | GPUStack UI |
| 33 | `src/renderer/src/pages/settings/ProviderSettings/ProviderOAuth.tsx` | 6 個 OAuth provider 都被刪 |

### C. 保留但需檢視類（不需修改，僅驗證不破）

| # | 檔案路徑 | 檢視重點 |
|---|---|---|
| C1 | `src/renderer/src/pages/code/*` | Q2=A 範圍外；驗證 runtime 找不到 provider 時不 crash |
| C2 | `src/main/services/AnthropicService.ts` | KEEP（anthropic 保留） |
| C3 | `src/main/services/CopilotService.ts` | KEEP（copilot 保留） |
| C4 | `src/main/services/VertexAIService.ts` | 保留檔案（被 OpenClawService 引用），但 IPC handler 移除（看實際 ipc.ts 註冊） |
| C5 | `src/main/services/OpenClawService.ts` | 不動（Code Tools 範圍外） |
| C6 | `packages/ai-sdk-provider/` | Q5=B 保留檔案，僅從 coreExtensions 拔註冊 |
| C7 | `patches/@anthropic-ai__vertex-sdk*.patch` | 保留（patch 套用不會因 provider UI 移除而失效） |
| C8 | `src/renderer/src/types/provider.ts` | Q3=B 保留 `SystemProviderIdSchema` 全 65 條 enum |
| C9 | `src/renderer/src/store/migrate.ts` 1~207 | 不動歷史 migration |
| C10 | `src/renderer/src/aiCore/utils/{reasoning,options,websearch}.ts`、`prepareParams/parameterBuilder.ts`、`services/listModels.ts`、`plugins/*.ts` | 保留所有 `case SystemProviderIds.xxx:` 分支（dead code 但 type-safe） |
| C11 | `src/renderer/src/config/models/{openai,qwen,reasoning,tooluse,vision,websearch,embedding,logo}.ts` | 保留 65 provider 的 model list constants（被 default.ts、其他模組引用） |
| C12 | `src/renderer/src/config/preprocessProviders.ts`、`webSearchProviders.ts` | 不在 LLM provider 範圍，不動 |

---

## 資料流分析

### 流程 1：應用啟動 → Redux Hydration → ProviderList 渲染

```
LOCALSTORAGE ──▶ redux-persist ──▶ migrate(208) ──▶ LlmState.providers ──▶ ProviderList.filter ──▶ UI
      │                │                  │                 │                      │                  │
      ▼                ▼                  ▼                 ▼                      ▼                  ▼
  [empty?]         [version<208?]    [filter throws?]   [providers=[]?]     [keep_list mismatch?]  [empty?]
  [corrupt?]       [migration miss?]  [_deprecated     [defaultModel       [user-added provider    [scroll to
                                       overflow?]      ref dead model?]    in keep list?]         empty state]
```

**Shadow paths**:
- **nil/corrupt localstorage** → redux-persist 預設 fallback 至 `initialState`，9 個 provider 完整存在 ✓
- **migration 208 throws** → migrate.ts pattern 是 `try { ... } catch { return state }`；錯誤被吞掉，state 保持 v207；UI 會看到舊 65 個 provider，但 9 個保留的能正常工作。
- **_deprecatedProviders overflow** → 用戶若有 65 個 provider，備份欄位也是 65 個，JSON size 增加 ~10KB。可接受。
- **defaultModel 引用被軟刪的 provider** → migration 208 內檢測：`state.llm.defaultModel.provider` 若在被刪集合，重設為 ollama placeholder。

### 流程 2：用戶在設定頁新增自訂 provider

```
USER click "+ Add Provider" ──▶ AddProviderPopup ──▶ name/type/logo ──▶ addProvider({id:uuid, isSystem:false}) ──▶ ProviderList re-render
        │                              │                      │                        │                                 │
        ▼                              ▼                      ▼                        ▼                                 ▼
   [no input?]                  [logo upload fail?]    [name dup?]            [Redux error?]                    [persist write fail?]
```

**Shadow paths**: 既有 add flow 不動，UI 仍允許任意自訂 provider（這是用戶刪資料後的救命稻草）。Type 仍可選 `openai-compatible` 接任何被刪 provider 的 endpoint。

### 流程 3：Onboarding（首次啟動）

```
First launch ──▶ OnboardingPage ──▶ WelcomePage(改寫) ──▶ ProviderPopup.show() ──▶ 用戶選 provider ──▶ 設 apiKey ──▶ SelectModelPage
       │              │                     │                       │                         │                    │                  │
       ▼              ▼                     ▼                       ▼                         ▼                    ▼                  ▼
  [skipped?]   [render error?]    [跳過 popup?]            [closed without           [enabled=false?]       [key empty?]      [no models?]
                                                              selecting?]
```

**Shadow paths**:
- 用戶 skip onboarding → `SkipButton` 既有；不變
- popup 關閉未選 → `hasAvailableProvider` 為 false，停留 welcome；不變
- 預設 fallback：若用戶完全 skip，default provider 是 ollama，default model 是 ollama placeholder；當用戶連 Ollama 都沒裝，chat 會 fail 但不 crash（呼叫 fetchModels 拋 network error → toast）

### 流程 4：既有用戶升級（v207 → v208）

```
舊用戶啟動 ──▶ migrate 208 ──▶ split providers(keep / drop) ──▶ 寫回 state ──▶ persist save ──▶ ProviderList only show 9
      │             │                       │                            │                  │                       │
      ▼             ▼                       ▼                            ▼                  ▼                       ▼
  [version=207]  [throw?]            [keep_list 變化?]            [_deprecated 過大?]  [write fail?]          [used cherryin model?]
                                                                                                              → defaultModel 重設
```

**Shadow paths**:
- migration 失敗 → state 維持 v207（catch return state），UI 仍能用，但 9 個保留 provider 也可正常運作（因為 SYSTEM_PROVIDERS_CONFIG 已縮減，新增的 provider 不會跑出舊資料）
- 用戶舊有 default model = `qwen / cherryai` → migration 內檢測並重設 `defaultModel/quickModel/translateModel` 為 ollama placeholder
- 用戶舊有自訂 model 掛在 `cherryin` provider 下 → 隨 cherryin 一起進 `_deprecatedProviders`

---

## 錯誤處理登記表

| 方法/路徑 | 可能失敗原因 | 錯誤類型 | 處理方式 | 使用者可見? |
|---|---|---|---|---|
| `migrate['208'](state)` | `state.llm` 結構異常、circular reference | TypeError / RangeError | `try { ... } catch (e) { logger.error('migrate 208 error', e); return state }`（沿用既有 pattern） | 否（log 記錄） |
| `migrate['208']` 內 KEEP_LIST 比對 | `provider.id` 為非字串（壞資料） | TypeError | filter callback 內 `String(p.id)` 安全轉換 | 否 |
| `WelcomePage.handleSelectProvider` | `ProviderPopup.show()` reject | Unhandled rejection | 既有 try/await；改寫後 wrap try/catch；toast 顯示 generic error | 是（toast） |
| `SelectModelPage` 當 `cherryInLoggedIn` 移除後 | 舊 page 渲染 props mismatch | TypeScript compile error | TDD 階段一併修正 | 否（compile time） |
| `FreeTrialModelTag` 點擊跳轉 | `/settings/provider?id=cherryin` 已不存在 | 路由 404 → 顯示空白頁 | 元件改為提早 return null，根本不渲染 → 永遠不會跳轉 | 否 |
| `ProviderSetting.tsx` 渲染 `isCherryIN` 分支 | 變數 `isCherryIN = provider.id === 'cherryin'` 後 `<CherryINOAuth>` 已刪 | Import error | 移除 import 與 conditional render | 否（compile time） |
| `oauth.ts oauthWithCherryIn` 被 import | 函式已刪 | TypeScript "Cannot find name" | 同步刪 import sites（WelcomePage） | 否（compile time） |
| `coreExtensions.find(name === 'cherryin')` | extension 不存在 | undefined → downstream 取屬性 crash | extensionRegistry 已 `has()` 檢查；返 false 走 fallback `openai-compatible` | 否 |
| `i18n.t('settings.provider.cherryin.xxx')` | i18n key 已刪 | 顯示 raw key 字串（i18next 預設） | `pnpm i18n:check` 在 lint 階段 catch；TDD 階段修齊所有引用 | 是（如果漏 catch） |

> **無 CRITICAL GAP**：所有 silent failure 都有 log 或編譯期 catch。

---

## 失敗模式登記表

| 程式碼路徑 | 失敗模式 | 已處理? | 有測試? | 使用者可見? | 恢復路徑 |
|---|---|---|---|---|---|
| Migration 208 | 用戶 state 結構異常 | ✓ try/catch return state | ✗ 需新增 | 否 | 用戶啟動下次再試（next launch retry） |
| Migration 208 | defaultModel 指向被刪 provider | ✓ migration 內重設為 ollama | ✗ 需新增 | 是（chat 不再用 qwen） | 用戶可從設定改 |
| Migration 208 | `_deprecatedProviders` 寫入失敗 | ⚠️ 整個 migration 被 catch；軟刪等於沒發生，state v207 但 UI v208 → UI 顯示 9 + 既有 65 個 | 部分 | 是 | 重啟（next launch retry） |
| ProviderList | 持久化 state 中殘留 isSystem=true 但 id 不在 SYSTEM_PROVIDERS_CONFIG | ✓ ProviderList 既有 fallback：`else if (provider.isSystem) { return [noteMenu, deleteMenu] }` — 顯示 + 可刪 | ✓ 既有 | 是（用戶看到舊 provider，可刪） | 用戶手動刪 |
| WelcomePage 簡化後 | 用戶按「Select Provider」但 popup 不開 | ⚠️ 既有無 timeout，可能卡住 | ✗ | 是（介面凍結） | 重啟 |
| coreExtensions 縮減後 | 有 plugin / 用戶 import 的 model 嘗試呼叫 cherryin extension | ⚠️ `extensionRegistry.has('cherryin')` 回 false → factory fallback 至 `openai-compatible` | ✗ 需新增 | 否（無聲 fallback） | 自動 fallback |
| FreeTrialModelTag 失效 | SelectModelPopup 預期顯示 free trial 標籤 | ⚠️ 元件 return null，使用者看不到 free trial CTA → 無 trial 功能 | ✗ | 是（失去 trial 入口，符合預期） | N/A，trial 取消是設計目標 |
| `setCherryInTokens` reducer 保留但 unused | Reducer 仍被 export，dead code | ✓ TypeScript 不報；oxlint 可能 warn `unused-exports` | ✗ | 否 | 標 `@deprecated` 註解 |
| i18n locale 移除後 | 其他 9 個 auto-translated locale 仍有舊 keys → 顯示舊翻譯 | ⚠️ `pnpm i18n:sync` 會清；`pnpm i18n:translate` 不會增加新 keys | 部分 | 否（看不到的 key） | TDD 階段執行 `pnpm i18n:sync` |

---

## 實作步驟

### 第一階段：Config 縮減（Phase 1 — 移除 provider config / registry）

**目的**：將 source-of-truth 的 9 個 provider 鎖定。後續階段都依賴此階段的 KEEP_LIST。

1. **定義 KEEP_LIST 常數**
   - 檔案：新建 `src/renderer/src/config/keepProviders.ts`
   - 行動：export `export const KEEP_PROVIDER_IDS: SystemProviderId[] = ['ollama', 'anthropic', 'openai', 'gemini', 'copilot', 'github', 'azure-openai', 'grok', 'nvidia']`；export `KEEP_PROVIDER_ID_SET = new Set(...)`
   - 原因：單一來源，後續 migration、UI filter、test 共用
   - 依賴：無
   - 風險：低

2. **縮減 `SYSTEM_PROVIDERS_CONFIG`**
   - 檔案：`src/renderer/src/config/providers.ts`
   - 行動：保留 9 個 KEEP_LIST 內的條目；刪除其餘 56 條；同步刪除 56 個 unused logo import；`PROVIDER_LOGO_MAP` 縮減；`PROVIDER_URLS` 縮減
   - 原因：UI 渲染來源
   - 依賴：步驟 1
   - 風險：中（檔案 ~1500 行，需 careful diff）

3. **保留 `CHERRYAI_PROVIDER` 常數但確認其不出現在 UI**
   - 檔案：`src/renderer/src/config/providers.ts`
   - 行動：`CHERRYAI_PROVIDER` 保留（被 `useProvider.ts`、`ApiService.ts` 引用）；確認沒被 `SYSTEM_PROVIDERS` 包含（它本來就獨立）
   - 原因：避免 trial 功能整批崩潰
   - 依賴：步驟 2
   - 風險：低

4. **改 default model 指向 ollama**
   - 檔案：`src/renderer/src/config/models/default.ts`
   - 行動：`SYSTEM_MODELS.defaultModel = [ollamaPlaceholder, ollamaPlaceholder, ollamaPlaceholder, ollamaPlaceholder]`；`ollamaPlaceholder` 新增為 `{ id: 'llama3', name: 'Llama 3', provider: 'ollama', group: 'Llama' }`；保留 `qwenModel` export（CHERRYAI_PROVIDER 仍用）
   - 原因：避免 default model.provider = 'cherryai' 在 UI 顯示時觸發 free trial CTA
   - 依賴：步驟 3
   - 風險：中（影響首次啟動用戶看到的 default）

5. **縮減 `packages/shared/config/providers.ts`**
   - 檔案：`packages/shared/config/providers.ts`
   - 行動：`CLAUDE_OFFICIAL_SUPPORTED_PROVIDERS = []`；`CLAUDE_SUPPORTED_PROVIDERS = []`；移除 `SILICON_ANTHROPIC_COMPATIBLE_MODELS`、`isSiliconAnthropicCompatibleModel`、`SILICON_ANTHROPIC_API_HOST` exports（檢查 import sites）
   - 原因：跨進程共享配置同步
   - 依賴：步驟 1
   - 風險：中（被多處 import，需 grep 確認所有 import sites 都仍可編譯）

6. **縮減 `coreExtensions` 與 `extensions`**
   - 檔案：
     - `packages/aiCore/src/core/providers/core/initialization.ts`：`coreExtensions` 移除 `CherryInExtension`、`DeepSeekExtension`、`OpenRouterExtension`；保留 `OpenAIExtension`、`AnthropicExtension`、`AzureExtension`、`GoogleExtension`、`XaiExtension`、`OpenAICompatibleExtension`
     - `src/renderer/src/aiCore/provider/extensions/index.ts`：`extensions` 只留 `OllamaExtension`、`GitHubCopilotExtension`；移除 `GoogleVertexExtension`、`GoogleVertexAnthropicExtension`、`BedrockExtension`、`PerplexityExtension`、`MistralExtension`、`HuggingFaceExtension`、`GatewayExtension`、`CerebrasExtension`、`AiHubMixExtension`、`NewApiExtension`、`VoyageExtension`、`TogetherAIExtension`、`GroqExtension`
   - 原因：runtime provider factory 不再嘗試解析被刪 provider
   - 依賴：步驟 1
   - 風險：高（影響 `getAiSdkProviderId`，可能讓既有 provider 走錯 fallback）

7. **更新 ANTHROPIC_COMPATIBLE_PROVIDER_IDS**
   - 檔案：`src/renderer/src/pages/settings/ProviderSettings/ProviderSetting.tsx`
   - 行動：陣列只保留 `SystemProviderIds.ollama`（其他全是被刪 provider）；若空陣列，連 `canConfigureAnthropicHost` 邏輯一併簡化
   - 原因：UI 不再提供 Anthropic API host 切換選項給已不存在的 provider
   - 依賴：步驟 2
   - 風險：低

**Phase 1 成功標準**：
- `SYSTEM_PROVIDERS.length === 9`
- `pnpm typecheck` 通過（compile 不破）
- `getAllProviderIds()` 結果只含保留 provider 的 id + alias + variant
- KEEP_LIST 唯一定義在 `keepProviders.ts`，無 magic array

**預估複雜度：高**

---

### 第二階段：UI 移除（Phase 2 — 移除 UI 選單 / 圖示 / Settings panel）

**目的**：拔掉被刪 provider 的 React 元件，避免編譯期 unused import 警告。

8. **刪除 10 個 provider-專屬 settings panel 檔案**
   - 檔案：見 B 區 #24-33
   - 行動：`git rm` 各檔案
   - 原因：對應 provider 已不存在
   - 依賴：步驟 9（移除 import 後再刪檔，避免中間態 compile fail）
   - 風險：低

9. **移除 ProviderSetting.tsx 對被刪 panel 的 import 與 conditional**
   - 檔案：`src/renderer/src/pages/settings/ProviderSettings/ProviderSetting.tsx`
   - 行動：
     - 移除 import：`CherryINOAuth`, `CherryINSettings`, `DMXAPISettings`, `OVMSSettings`, `LMStudioSettings`, `AwsBedrockSettings`, `VertexAISettings`, `GPUStackSettings`, `ProviderOAuth`
     - 移除 conditional renders：`{isCherryIN && ...}`, `{provider.id === 'ovms' && ...}`, `{isDmxapi && ...}`, `{provider.id === 'lmstudio' && ...}`, `{provider.id === 'gpustack' && ...}`, `{provider.id === 'aws-bedrock' && ...}`, `{provider.id === 'vertexai' && ...}`, `{isProviderSupportAuth(provider) && <ProviderOAuth>}`
     - 移除 `isCherryIN`, `isDmxapi` 變數
     - 移除 `noAPIInputProviders`, `hideApiInput` 相關邏輯（aws-bedrock 已不在）
     - 簡化 `noAPIKeyInputProviders = ['copilot']`（vertexai 移除）
   - 原因：UI 主控元件清理
   - 依賴：步驟 1
   - 風險：中

10. **簡化 ProviderList.tsx**
    - 檔案：`src/renderer/src/pages/settings/ProviderSettings/ProviderList.tsx`
    - 行動：
      - 移除 `getIsOvmsSupported`、`isOvmsSupported` SWR、`provider.id === 'ovms' && !isOvmsSupported` filter
      - 移除 OVMS-專屬 ImageStorage logo loading 特例（若有）
    - 原因：OVMS 已不在
    - 依賴：步驟 8
    - 風險：低

11. **修正 FreeTrialModelTag**
    - 檔案：`src/renderer/src/components/FreeTrialModelTag.tsx`
    - 行動：兩處 `providerId = 'cherryin'` 改為提早 `return null`；最終整個 if-else 鏈內無有效 providerId 賦值時也回 null
    - 原因：cherryin 已刪，trial CTA 無 target
    - 依賴：步驟 1
    - 風險：低

12. **修正 agent-model-popup.tsx 的 prioritizedProviderIds**
    - 檔案：`src/renderer/src/components/Popups/SelectModelPopup/agent-model-popup.tsx`
    - 行動：`prioritizedProviderIds={['cherryin']}` → `prioritizedProviderIds={['ollama', 'anthropic']}`
    - 原因：cherryin 已刪；改為保留 provider
    - 依賴：步驟 1
    - 風險：低

**Phase 2 成功標準**：
- 設定頁面 sidebar 只列 9 個 provider
- 點擊任一 provider 進入 detail 頁無 import error、無空白區塊
- `pnpm typecheck` 通過

**預估複雜度：中**

---

### 第三階段：OAuth / 特殊 handler / hook 清理（Phase 3）

13. **清理 oauth.ts**
    - 檔案：`src/renderer/src/utils/oauth.ts`
    - 行動：移除 `oauthWithSiliconFlow`, `oauthWithAihubmix`, `oauthWithPPIO`, `oauthWithTokenflux`, `oauthWith302ai`, `oauthWithAionly`, `oauthWithCherryIn`, `providerCharge`, `providerBills`；移除對應 import（PPIO_APP_SECRET, PPIO_CLIENT_ID, SILICON_CLIENT_ID, TOKENFLUX_HOST）
    - 原因：對應 OAuth provider 都被刪
    - 依賴：步驟 14、15、16（先移除 import sites）
    - 風險：中

14. **清理 WelcomePage 與 OnboardingPage**
    - 檔案：
      - `src/renderer/src/pages/onboarding/components/WelcomePage.tsx`
      - `src/renderer/src/pages/onboarding/OnboardingPage.tsx`
      - `src/renderer/src/pages/onboarding/components/SelectModelPage.tsx`
    - 行動：
      - WelcomePage：移除 `oauthWithCherryIn` import、`handleCherryInLogin` function、CherryIN OAuth button JSX、`setCherryInLoggedIn` prop、`useProvider('cherryin')` 呼叫；保留 `handleSelectProvider` 並作為主 CTA
      - OnboardingPage：移除 `cherryInLoggedIn` state 與 `setCherryInLoggedIn` prop chain
      - SelectModelPage：移除 `cherryInLoggedIn` prop 與 `{!cherryInLoggedIn && ...}` 分支
      - i18n keys（`onboarding.welcome.login_cherryin`, `onboarding.welcome.subtitle`, `onboarding.toast.connected`）保留或改寫為通用 onboarding 文案
    - 原因：cherryin 已刪
    - 依賴：步驟 1
    - 風險：中（UI 流程變動）

15. **清理 ProviderService**
    - 檔案：`src/renderer/src/services/ProviderService.ts`
    - 行動：`isProviderSupportAuth = () => false`、`isProviderSupportCharge = () => false`（保留函式 signature 避免 import 沒地方接）
    - 原因：6 個 OAuth-support provider 都被刪
    - 依賴：步驟 8
    - 風險：低

16. **清理 utils/provider.ts**
    - 檔案：`src/renderer/src/utils/provider.ts`
    - 行動：
      - `getClaudeSupportedProviders`：保留實作（`CLAUDE_SUPPORTED_PROVIDERS` 已空，filter 結果只剩 type==='anthropic' 與 anthropicApiHost 設定者，符合預期）
      - `NOT_SUPPORT_ARRAY_CONTENT_PROVIDERS = []`（原 6 個都被刪）
      - `NOT_SUPPORT_DEVELOPER_ROLE_PROVIDERS = []`（poe/qiniu 被刪）
      - `NOT_SUPPORT_STREAM_OPTIONS_PROVIDERS = []`（mistral 被刪）
      - `NOT_SUPPORT_QWEN3_ENABLE_THINKING_PROVIDER = ['ollama', 'nvidia']`（lmstudio、gpustack 被刪，但 ollama/nvidia 保留）
      - `SUPPORT_SERVICE_TIER_PROVIDERS = ['openai', 'azure-openai']`（groq 被刪）
      - `NOT_SUPPORT_VERBOSITY_PROVIDERS = []`（groq 被刪）
      - `isNewApiProvider` 內 array 改為僅 `['new-api']`（cherryin/aionly 被刪）→ 但 new-api 也被刪，這個函式可改回 `provider.type === 'new-api'`，array 改為空
      - `NOT_SUPPORT_API_KEY_PROVIDERS = ['ollama', 'copilot']`（lmstudio/vertexai/aws-bedrock 被刪；ollama/copilot 保留）
      - `NOT_SUPPORT_API_VERSION_PROVIDERS = ['github', 'copilot']`（perplexity 被刪）
      - `isSupportAnthropicPromptCacheProvider`：移除 `provider.id === aihubmix/openrouter`
      - `isSupportUrlContextProvider`：移除 `provider.id === cherryin`
    - 原因：保留所有函式但清空 dead 引用
    - 依賴：步驟 1
    - 風險：高（這檔案被 30+ 處引用，函式行為微變可能影響保留 provider）

17. **驗證 ipc 註冊 / main process 清理**
    - 檔案：
      - `packages/shared/IpcChannel.ts`：保留 CherryIN_* enum 條目（避免破壞既有 IPC type，dead code）
      - `src/main/ipc.ts`：移除對 `CherryINOAuthService` 的 IPC handler 註冊（找 `IpcChannel.CherryIN_*`）
      - `src/main/services/CherryINOAuthService.ts`：整檔刪除
      - `src/main/services/VertexAIService.ts`：**保留**（被 OpenClawService 引用，Q2=A 範圍外）
      - `src/main/services/OpenClawService.ts`：不動
    - 原因：避免 dead IPC handler 持續監聽
    - 依賴：步驟 14
    - 風險：中

**Phase 3 成功標準**：
- onboarding 首次啟動 flow 不顯示任何 CherryIN 字樣
- 6 個 OAuth provider 流程完全失效（無 import 殘留）
- `pnpm typecheck` 通過

**預估複雜度：中**

---

### 第四階段：i18n 清理（Phase 4）

18. **移除 source locales 的 `provider.{被刪 id}` keys**
    - 檔案：
      - `src/renderer/src/i18n/locales/en-us.json`
      - `src/renderer/src/i18n/locales/zh-cn.json`
      - `src/renderer/src/i18n/locales/zh-tw.json`
    - 行動：`provider` namespace 只保留 9 個 keep id；移除 cherryin/silicon/aihubmix 等 56 個 + 歷史殘留 (qwenlm, zhinao, gitee-ai, o3)
    - 原因：i18n_check 會 catch 未使用 / orphan keys
    - 依賴：Phase 3 完成（其他模組 import 已清）
    - 風險：中（JSON 編輯小心 trailing comma）

19. **移除 onboarding / settings.code / 其他散布的 CherryIN 字串**
    - 檔案：同 #18 三檔
    - 行動：grep 全 source locale 找 `cherryin`、`CherryIN`，逐筆移除或改寫
    - 對象 keys（從 grep 結果）：`onboarding.welcome.connected`, `onboarding.welcome.login_cherryin`, `onboarding.welcome.subtitle`（含 CherryIN 字樣的版本）, `provider.cherryin`, `settings.code.provider.cherryin`（若存在）, `settings.cherryin.*`
    - 依賴：步驟 18
    - 風險：低

20. **執行 i18n 工具**
    - 行動：tdd-coordinator 階段執行 `pnpm i18n:sync`（讓 auto-translated locale 自動同步）；不執行 `pnpm i18n:translate`（避免額外 API 呼叫）
    - 原因：10 個次要 locale 由 sync 工具清理
    - 依賴：步驟 19
    - 風險：低

**Phase 4 成功標準**：
- `pnpm i18n:check` 通過
- 設定頁面對 9 個 keep provider 顯示正確 localized 名稱

**預估複雜度：低**

---

### 第五階段：Redux migration 與資料保護（Phase 5）

21. **新增 migration 208**
    - 檔案：`src/renderer/src/store/migrate.ts`
    - 行動：
      ```typescript
      '208': (state: RootState) => {
        try {
          const KEEP = new Set<string>(['ollama', 'anthropic', 'openai', 'gemini', 'copilot', 'github', 'azure-openai', 'grok', 'nvidia'])
          const allProviders = state.llm.providers || []
          const keepProviders = allProviders.filter((p) => KEEP.has(p.id) || !p.isSystem)
          const deprecatedProviders = allProviders.filter((p) => p.isSystem && !KEEP.has(p.id))

          state.llm.providers = keepProviders
          // 軟刪備份（用戶可從 logs 救回）
          ;(state.llm as any)._deprecatedProviders = deprecatedProviders

          // 重設 default models 若指向被刪 provider
          const isDeadProvider = (m: any) => m?.provider && !keepProviders.some((p) => p.id === m.provider) && m.provider !== 'cherryai'
          const ollamaPlaceholder = { id: 'llama3', name: 'Llama 3', provider: 'ollama', group: 'Llama' }
          if (isDeadProvider(state.llm.defaultModel)) state.llm.defaultModel = ollamaPlaceholder
          if (isDeadProvider(state.llm.quickModel)) state.llm.quickModel = ollamaPlaceholder
          if (isDeadProvider(state.llm.translateModel)) state.llm.translateModel = ollamaPlaceholder
          if (isDeadProvider(state.llm.topicNamingModel)) state.llm.topicNamingModel = ollamaPlaceholder

          // 清掉 cherryIn token 設定（OAuth flow 已不存在）
          if (state.llm.settings?.cherryIn) {
            state.llm.settings.cherryIn = { accessToken: '', refreshToken: '' }
          }

          logger.info('migrate 208 success', {
            keptCount: keepProviders.length,
            deprecatedCount: deprecatedProviders.length
          })
          return state
        } catch (error) {
          logger.error('migrate 208 error', error as Error)
          return state
        }
      }
      ```
    - 依賴：步驟 1
    - 風險：高（資料遷移錯誤會影響全 user base）

22. **更新 persistConfig version**
    - 檔案：`src/renderer/src/store/index.ts`
    - 行動：`version: 207` → `version: 208`
    - 原因：觸發 migration 208 執行
    - 依賴：步驟 21
    - 風險：低（但漏改會讓 migration 不執行）

23. **更新 LlmState type 加入 `_deprecatedProviders`**
    - 檔案：`src/renderer/src/store/llm.ts`
    - 行動：
      ```typescript
      export interface LlmState {
        // ... existing
        /** @deprecated 內部備份欄位，存放 j7 fork provider slim-down 時被軟刪的 system providers，UI 不渲染 */
        _deprecatedProviders?: Provider[]
      }
      ```
    - 原因：type-safe 存取 backup field
    - 依賴：步驟 21
    - 風險：低

24. **保留 setCherryInTokens reducer 但標 deprecated**
    - 檔案：`src/renderer/src/store/llm.ts`
    - 行動：在 `setCherryInTokens` 與 `clearCherryInTokens` 上方加 `/** @deprecated CherryIN OAuth removed in j7 fork; reducer kept for type compatibility */`，但不刪除（避免 export breaking）
    - 原因：避免 import 端 type 不存在
    - 依賴：無
    - 風險：低

25. **單元測試 migration 208**
    - 檔案：新建 `src/renderer/src/store/__tests__/migrate-208.test.ts`
    - 行動：
      - happy path：65 providers in → 9 kept + 56 deprecated out
      - empty path：providers=[] → providers=[] + deprecated=[]
      - cherryai default model 不會被 isDeadProvider 誤判（mock provider='cherryai' 不應被算 dead）
      - 自訂 provider（isSystem=false）保留
      - defaultModel 指向被刪 provider → 重設為 ollamaPlaceholder
      - state.llm 結構異常 → catch 並 return state（不 throw）
    - 依賴：步驟 21
    - 風險：低

**Phase 5 成功標準**：
- migration 208 在 unit test 中各 case pass
- 既有 v207 用戶啟動後，UI 只看到 9 個 keep provider；底層 `_deprecatedProviders` 有 56 筆備份

**預估複雜度：高**

---

### 第六階段：驗證 / 文件 / 收尾（Phase 6）

26. **執行 `pnpm build:check`**
    - 行動：`pnpm build:check`（= `pnpm lint && pnpm test`）
    - 失敗模式：
      - i18n key 殘留 → 回 Phase 4 修
      - typecheck 報錯 → 回 Phase 1-3 修
      - test 失敗 → 修對應 test（特別是 `provider.test.ts`、`websearch.test.ts`、`reasoning.test.ts`、`options.test.ts`、`providerConfig.test.ts`、`ErrorDiagnosisService.test.ts`、`streamCallback.integration.test.ts`）
    - 依賴：所有前述階段
    - 風險：高（CI gate）

27. **更新 CLAUDE.md 加入 j7 fork 說明**
    - 檔案：`CLAUDE.md`
    - 行動：在 `## Important Notes` 區塊加：
      ```markdown
      ### j7 Fork: Provider Slim-down (2026-05)

      This `j7` branch deliberately reduces the system providers from 65 to 9
      to focus on a curated provider set:
      - Ollama (default), Anthropic, OpenAI, Gemini
      - GitHub Copilot, GitHub Models, Azure OpenAI, Grok, NVIDIA

      Strategy:
      - `SystemProviderIdSchema` enum **kept intact** (65 entries) to preserve
        compile-time switch coverage in aiCore/utils/{reasoning,options,websearch}.ts
      - `SYSTEM_PROVIDERS_CONFIG`, `PROVIDER_URLS`, `PROVIDER_LOGO_MAP` reduced to 9
      - Migration 208 soft-deletes existing user data to `state.llm._deprecatedProviders`
      - CherryIN OAuth flow removed; onboarding simplified to "Select Provider" CTA

      Rebase notes: when merging upstream changes touching provider config,
      use `git rerere` to handle SYSTEM_PROVIDERS_CONFIG conflicts; new providers
      from upstream are NOT auto-added — explicitly add to KEEP_PROVIDER_IDS if desired.
      ```
    - 原因：未來 rebase 與其他開發者參考
    - 依賴：所有實作完成
    - 風險：低

28. **手動 smoke test**
    - 行動：
      - 啟動 `pnpm dev`
      - 首次啟動（清 localStorage）→ onboarding welcome 應無 CherryIN 字樣 → 點 Select Provider → 看到 9 個 provider
      - 設定頁面 → sidebar 只 9 個 → 各 provider 點進去 settings panel 正常渲染
      - 既有用戶模擬：手動寫 localStorage v207 state 含 cherryin/silicon/aihubmix → 啟動後檢查 `localStorage` 內 `_deprecatedProviders` 有備份
      - chat 一輪確認 default model 走 ollama（需本機有 ollama 或會 fail 但要 graceful fail）
    - 依賴：步驟 26 通過
    - 風險：低

**Phase 6 成功標準**：
- `pnpm build:check` 全綠
- smoke test 4 個情境皆過
- CLAUDE.md 已更新

**預估複雜度：中**

---

## 測試策略

### 單元測試（新增 / 修改）

| 測試檔案 | 涵蓋範圍 |
|---|---|
| `src/renderer/src/store/__tests__/migrate-208.test.ts`（**新增**） | migration 208 的 6 種 case |
| `src/renderer/src/utils/__tests__/provider.test.ts`（修改） | 移除被刪 provider 的斷言 |
| `src/renderer/src/aiCore/utils/__tests__/{reasoning,options,websearch}.test.ts`（修改） | 移除被刪 provider 的 case；保留 type-safe 結構 |
| `src/renderer/src/aiCore/provider/__tests__/providerConfig.test.ts`（修改） | 對應 providerConfig.ts 縮減 |
| `src/renderer/src/services/__tests__/ErrorDiagnosisService.test.ts`（修改） | cherryai 相關判斷確認仍 work |
| `src/renderer/src/store/thunk/__tests__/streamCallback.integration.test.ts`（修改） | cherryai 相關場景檢查 |

### 整合測試
- Onboarding flow E2E：首次啟動 → Select Provider → 完成
- ProviderList CRUD：9 個 system + N 個自訂

### 測試執行指令
- `pnpm test:renderer`（含 store / utils / components）
- `pnpm test:main`（含 services / IPC）
- `pnpm test:aicore`（aiCore package）
- `pnpm build:check`（lint + test 整合）

### 關鍵邊界情況
- 持久化 state 為空（首次啟動）
- 持久化 state version=1（古早用戶，連跑 207 次 migration）
- 持久化 state 含 cherryin 且有 apiKey 與自訂 model（軟刪 + 備份正確）
- 持久化 state 的 `defaultModel.provider = 'cherryai'`（不應被誤判為 dead provider）
- 用戶自訂 provider（isSystem=false）id 恰好等於被刪 system provider id（如手動 add 一個 id='silicon'）→ 應**保留**

---

## 依賴項目

- `pnpm`（≥10.27.0）
- `tsgo`（typecheck）
- 無新增外部 dependency（純刪減）

---

## 風險與緩解措施

- **高**：Migration 208 寫錯導致全 user base 資料異常 → 完整 unit test + try/catch 兜底 + 軟刪而非硬刪
- **高**：`coreExtensions` 縮減後 `extensionRegistry` resolution 走錯 → 保留 `OpenAICompatibleExtension` 作 fallback；測試覆蓋
- **中**：i18n 漏刪某 key 導致 `pnpm i18n:check` 失敗 → 預先 grep 完整 keys 清單；CI gate 強制
- **中**：刪除 `ProviderOAuth.tsx` 後 import 殘留 → typecheck 階段 catch
- **低**：CHERRYAI_PROVIDER 殘留導致 free trial 顯示異常 → FreeTrialModelTag 改 early return
- **低**：v2 upstream rebase 衝突 → CLAUDE.md 已加說明 + git rerere

---

## 錯誤處理策略

- **Migration**：所有 migration 用 `try { ... } catch (e) { logger.error(...); return state }` 守護；個別 user 資料異常不影響 app 啟動
- **Runtime provider lookup**：`extensionRegistry.has(id)` 先查；無則 fallback `openai-compatible`
- **UI**：被刪 provider 若殘留在 state，ProviderList 的既有 fallback（`provider.isSystem && !isSystemProvider(provider)` → show with deleteMenu）讓用戶手動刪
- **Onboarding**：用戶按 Select Provider 後 popup 異常 → toast generic error；無資料時保留 SkipButton 退出路徑

---

## 成功標準

- [ ] `pnpm build:check` 全綠
- [ ] 設定 > 模型提供者 頁面 sidebar 顯示且僅顯示 9 個保留 provider（依用戶指定順序）
- [ ] 點擊 9 個 provider 任一進入詳情頁，可正常渲染 settings panel、ApiKey input、Host input、Model list
- [ ] 既有用戶（v207 持久化資料含 65 個 provider）升級後：
  - UI 只看到 9 個
  - localStorage 的 `_deprecatedProviders` 含 56 個原資料備份
  - `defaultModel/quickModel/translateModel` 若曾指向被刪 provider，重設為 ollama placeholder；指向 `cherryai` 者保留不變
- [ ] 新用戶 onboarding：welcome 頁無 CherryIN 字樣，CTA 為「Select Provider」，點擊後正常開 ProviderPopup
- [ ] `pnpm i18n:check` 通過，無殘留 `provider.{被刪 id}` keys
- [ ] `CLAUDE.md` 新增 j7 fork section
- [ ] Code Tools 頁面（範圍外）啟動不 crash（即便其 hardcoded provider list 有 cherryin/aihubmix）
- [ ] 6 個 OAuth provider 流程完全失效（無入口、無 button、無 IPC handler）
- [ ] `coreExtensions` array 只含 6 個 core extensions（openai, anthropic, azure, google, xai, openai-compatible）
- [ ] `extensions`（renderer aiCore）array 只含 2 個（ollama, github-copilot）

---

## 預估複雜度：高

> 影響 ~33 個檔案（21 修改 + 10 刪除 + 2 新建：keepProviders.ts、migrate-208.test.ts）；migration 208 涉及全 user base 資料；i18n 跨 3 source locale + 10 auto-translated locale；coreExtensions 改動影響 runtime provider resolution。

---

## 警示訊號自檢

- ✅ 計劃有明確檔案路徑與行號方向
- ✅ 6 個階段每階段可獨立交付（Phase 1 完成後 typecheck 還能通；Phase 2 完成後 UI 已乾淨；Phase 5 完成後資料安全）
- ✅ 含完整錯誤處理登記表（無 silent failure）
- ✅ 含完整失敗模式登記表（9 個失敗路徑都有恢復方案）
- ✅ 資料流圖（4 個流程）含 shadow paths
- ✅ 測試策略明確（單元 + 整合 + smoke）
- ✅ 限制條件（8 條 OUT OF SCOPE）防止 scope creep
- ⚠️ 未繪製狀態機圖（本任務無狀態機，N/A）

---

## Hand-off

> **下一個 agent：`@zenbu-powers:tdd-coordinator`**
>
> 請依本計劃 6 個 Phase 依序執行：
> - 每個 Phase 內可派發給適當 sub-agent（如 React 元件修改 → `react-master`；migration / 資料層 → 通用 implementer；i18n 清理 → 通用）
> - Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 嚴格順序執行（互有依賴）
> - 每階段完成執行 `pnpm typecheck` smoke；Phase 6 才執行完整 `pnpm build:check`
> - 不需另行徵求用戶同意，直接執行
> - 完成後請依 `gh-create-pr` skill 開 PR，PR title 建議：`refactor(providers): slim down system providers to 9 curated set [j7 fork]`
