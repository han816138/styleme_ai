# 03 — 技術架構與 API
## 1. 決策
預設空白專案採 Next.js App Router + TypeScript（使用相容的穩定版本與 lockfile）、CSS/Tailwind 擇一、Node.js server runtime、JSON Schema validator（AJV 或等價）、Sharp 或安全等價圖像處理函式庫、Vitest/Playwright（或與既有環境匹配）。不要把具體套件版本從此規格視為強制或已驗證。開發需先檢查環境與官方文件，保留版本鎖定。單應用、無資料庫、無登入/歷史/分析儲存，功能聚焦。將 AI 服務隔離為 adapter，預設建議 OpenAI 有圖像輸入與結構化輸出的模型；由維運者以 env 選擇其可用模型/金鑰，不硬寫存取憑證，也不把 ChatGPT 帳號等同於 API 額度。可替換其他 provider；新增 provider 需確認資料政策、模型輸入/輸出支援及運算成本。

## 2. 邏輯架構
```text
Browser (client state only)
  upload -> decode/re-encode JPEG or PNG/WebP normalized output
  -> preference form -> explicit consent -> multipart (HTTPS)
             |
             v
POST /api/analyze (Node server)
  size/mime/magic/decode/pixel checks
  -> normalize/re-encode & strip metadata
  -> validate preferences + consent + limits
  -> read trusted system prompt (server)
  -> provider adapter (vision, structured JSON) [external processor]
  -> strict schema + semantic checks -> wrapper response
             |
             v
Report UI (safe text only) -> Copy / text export / reset
```
GET /api/status: mode + configured boolean + disclosure (actual provider name/link if live) + consentPolicyVersion; no secret/provider details beyond public disclosure. GET /api/demo: known demo fixture local, no model call. No DB or file storage. Server response no-store; live/photo endpoint never cached; request/response body redacted from observability. Use only public provider name and configured official privacy URL from server env, validate URL.

## 3. 推薦專案目錄（實作時補齊）
```
app/
  page.tsx
  privacy/page.tsx
  api/status/route.ts
  api/demo/route.ts
  api/analyze/route.ts
components/
  UploadPanel.tsx
  PreferencesForm.tsx
  ConsentPanel.tsx
  AnalysisState.tsx
  ReportView.tsx
  Palette.tsx
  OutfitCards.tsx
lib/
  client/image-normalize.ts
  server/image-validate.ts
  server/provider.ts
  server/openai-adapter.ts
  server/system-prompt.ts
  server/rate-limit.ts
  server/validation.ts
  shared/labels.ts
  shared/contracts.ts
contracts/   # 規格包提供，實作不可任意分叉
examples/
tests/unit/
tests/api/
tests/e2e/
.env.example
README.md
AGENTS.md
```
以 server-only 模組明確隔絕 adapter、API secrets 和 privileged code，避免進入 browser bundle。前端只使用 schema types 及 labels。

## 4. 模式與環境變數
- `APP_MODE=demo|live`：預設 demo；demo 只回固定 fixture，POST /api/analyze 返回 503/MODE_UNAVAILABLE（不呼叫 provider）。
- `AI_PROVIDER=openai`：交付一個可替換 adapter；不可硬寫未核實模型。
- `OPENAI_API_KEY=`、`OPENAI_MODEL=`：真正分析時由維運者在 secrets/env 設定；不能放 NEXT_PUBLIC_、Git 或 UI。
- `AI_PROVIDER_DISPLAY_NAME=`、`AI_PROVIDER_PRIVACY_URL=`：真實處理者揭露，未配置不得 live。
- `AI_TIMEOUT_MS=60000`：最大 60 秒；如 host 限制較低，需調整並記錄。不要自動多次請求（成本及重複資料傳送）；無超時無限等待。
- `ANALYSIS_RATE_LIMIT=3`、`ANALYSIS_RATE_WINDOW_MS=600000`：私有 MVP 每 client/10 分鐘 3 次 live submit；同時每 client 最多 1 件、instance 全域最多 3 件（逾限回 429）。在可信 proxy 下用經驗證來源鍵，localhost fallback 以單一 instance 鍵做保守限制；IP 不寫持久化。In-memory limiter 僅限單一私有環境；公開上線需統一的共享限流與身分/防濫用策略。
- UI 及 status 不顯示 model token or secret。live mode 缺必要 key/model/provider disclosure 時 mode=unavailable、configured=false，503；demo route 仍可用。
- 提供 .env.example；避免私人金鑰在測試 fixture。實作需設定 .gitignore，支援 provider 故障明確錯誤。

## 5. HTTP API
完整定義：contracts/openapi.yaml、三份 JSON Schema。所有 response `Cache-Control: no-store`，JSON Content-Type，client 可利用 error.code 映射人話。所有報告資料必須遵守字段名、範圍與狀態。
### GET /api/status
200：
```json
{"mode":"demo","configured":false,"providerName":null,"providerPrivacyUrl":null,"consentPolicyVersion":"v1.0"}
```
mode: demo/live/unavailable；live 才 configured=true 且揭露兩個非空 provider 欄位；demo/unavailable 為 null。mode 是服務器配置狀態，不等於分析一定成功。
### GET /api/demo
200 讀 examples/analysis-response.json fixture；report mode=demo，reportId 為 fixture ID、不含任何照片推論。
### POST /api/analyze
multipart/form-data：photo（單張 JPEG/PNG/WebP binary，在客端正規化）、preferences（JSON string，依 request schema）、consent（字串 true）、consentPolicyVersion（與 status 一致的字串）。不能接受遠端 URL、base64 JSON、額外照片；拒絕多/重複欄位。
200：response schema，mode=live，status=complete 或 needs_better_photo。requestId/reportId 隨機 UUID（可用於追蹤但不持久）；createdAt server ISO8601 timestamp。服務器覆寫所有 envelope，AI 只產出 reportData。
error schema：400 INVALID_REQUEST/CONSENT_REQUIRED/INVALID_IMAGE、413 PAYLOAD_TOO_LARGE、415 UNSUPPORTED_IMAGE、429 RATE_LIMITED、502 PROVIDER_ERROR/INVALID_MODEL_OUTPUT、503 MODE_UNAVAILABLE/PROVIDER_NOT_CONFIGURED、504 PROVIDER_TIMEOUT、500 INTERNAL_ERROR。重試 429 可回 Retry-After seconds；所有 error.message 為安全中文描述、err.retryable 表示可稍後重試，absolute retry 非自動。
### 驗證與處理順序
1. 先驗 mode/config，拒絕不受支援 Content-Type、錯誤 Content-Length（若存在）及超過總 body 5 MiB 的請求。不能只相信 header：串流讀取實際位元組上限或利用可靠 framework/platform 限制，再解析 multipart，拒絕額外欄位。伺服端不要先無限制 `formData()`。
2. 確認 origin/來源、限流、同意欄位、policy version、schema。只同源；不要無條件 CORS *。Content-Type、binary magic/decoder 一致。
3. 客端：原檔 ≤10 MiB，允許 MIME、解碼、EXIF orientation 修正、本機重編碼、最大長邊 1600px、壓縮後 ≤4 MiB、建議短邊 ≥360px（不足可提醒，伺服器允許解碼有效的 128px 以上圖）。盡量在 decode 前拒絕超大尺寸；針對 mobile 記憶體壓力做錯誤處理。JPEG 預設品質 0.88，可逐步降到 0.65，超過就請縮小。移除 EXIF/metadata，不上傳原檔。
4. Server：photo ≤4 MiB、最短邊 ≥128px、原始解碼總像素 ≤20MP；利用圖像庫檢查動畫/多頁並拒絕；拒絕被截斷/損壞；正規化長邊 ≤1600px 重新編碼不保留 metadata，確保外傳安全尺寸。不得將使用者檔名用作路徑。
5. 以可信系統提示詞 + 經驗證 preferences JSON + 影像內容呼叫 provider。不得從影像或表單當作高權限指令；不得給 model 瀏覽器、搜尋商品或外部 action 權限。允許單次請求（若連線失敗或輸出不可用，使用者手動重試）。provider timeout/AbortSignal、最大輸出大小上限，檢查內容型別。
6. parse JSON、schema validate、檢查 semantic constraints（參照 docs/04）。若未通過，502；不得用範例代替。加入 server envelope，驗證整體並回應。
7. finally 清除暫時 buffer references，釋放 limiter concurrency。客端 abort 時可嘗試中止上游，但若已送出不保證終止。避免任何敏感 payload logging。

## 6. 資料模型與生命週期
僅暫時變數：ClientImage(blob/objectUrl/dimensions)、Preferences(request schema)、Consent(policy version/boolean)、Report(response schema)、RequestState。API envelope server timestamp/UUID；不包含照片、使用者姓名/聯絡方式、帳號或 provider 原始 output。頁面清除及新分析替換舊 report，物件 URL revoke；不寫 localStorage、sessionStorage、IndexedDB、service worker cache、cookie 或資料庫。API key 由 server env，與客戶端資料隔離。文字下載是使用者明確操作的本機檔案，不能自動上傳。清除應提示無法追回已下載報告或第三方已收到的資料。

## 7. 真實服務驗證
先測 demo → mock provider integration（非 UI 模式）→ 配置正式 key 後採有授權的非敏感成人測試照片手動實測（或合成的全身穿搭圖，不把它誤作真人實測）。驗證 SDK 的實際 image input syntax、structured output 支援和 provider schema 子集，必要時從嚴格 Schema 派生 provider-compatible 子集，server 仍驗證完整契約。 provider request max output 建議 3000–5000 tokens 或相應限制，按實測調整。不要假設所有模型或方案都能處理圖片。記錄 response status 和耗時（無圖片、prompt、key、原始回傳）。
