# 開發計畫：衣見自己 StyleMe AI MVP

日期：2026-12-26｜規格：v1.0（`docs/`、`contracts/`、`examples/`）

## 產品擁有者新增指示

- **手機與平板優先**：這兩種裝置最方便拍照。拍照是手機、平板上的主要按鈕，主要操作固定在拇指容易按到的底部；桌面只求完整可用。
- 使用技能：Ponytail（最少但完整的程式碼）、frontend-design（視覺方向）、Unslop（完工後去模板感）。

## 架構

單一 Next.js App Router 專案，無資料庫、無登入。照片與報告只存在記憶體。

```text
瀏覽器（React state）                         Node 伺服器（記憶體）
選照片 → 重新編碼 JPEG、去除 metadata          POST /api/analyze
填偏好 → 勾選同意 → multipart ───────────────▶ 模式 → 來源 → 併發/限流 → 5 MiB 串流上限
                                               → 同意/偏好 schema → 圖片驗證與重新編碼
報告（純文字渲染）◀── envelope ◀── schema + 語意檢查 ◀── provider adapter ──▶ AI 服務
GET /api/status：模式與揭露資訊　　GET /api/demo：固定範例，不呼叫 AI
```

| 位置 | 責任 | 需求 |
|---|---|---|
| `app/page.tsx`、`components/StyleMeApp.tsx` | 首頁與狀態機（landing／editing／analyzing／complete／needs-photo／error） | FR-01、10、12 |
| `components/PhotoPicker.tsx`、`lib/client/image-normalize.ts` | 拍照、相簿、預覽、本機重新編碼 | FR-02 |
| `components/PreferencesForm.tsx`、`lib/shared/labels.ts` | 偏好表單與繁中對照 | FR-03 |
| `components/ReportView.tsx`、`components/Garments.tsx`、`lib/shared/report-text.ts` | 報告、搭配示意圖、複製與下載 | FR-05～10、15 |
| `app/privacy/page.tsx` | 資料處理說明 | FR-04、14 |
| `app/api/*/route.ts` | HTTP 契約 | FR-11、12 |
| `lib/server/config.ts` | 模式與環境變數 | FR-11、14 |
| `lib/server/body.ts`、`image.ts`、`rate-limit.ts` | 位元組上限、圖片驗證、限流 | NFR-02、03 |
| `lib/server/provider.ts`、`openai-adapter.ts`、`system-prompt.ts` | 可替換的 AI adapter | FR-05、NFR-05 |
| `lib/server/validation.ts` | JSON Schema 與語意檢查 | FR-05～09 |

依賴：`next`、`react`、`sharp`（圖片）、`ajv` + `ajv-formats`（契約驗證）。OpenAI 以原生 `fetch` 呼叫，不加 SDK。樣式用一份純 CSS。

## 里程碑

| 階段 | 內容 | 完成條件 |
|---|---|---|
| M0 | Git、lockfile、schema validators、`.env.example` | fixtures 通過 schema |
| M1 | 介面與示範報告 | 無 key 可走完，360px 起可用 |
| M2 | API、圖片處理、adapter、語意檢查、限流 | mock provider 正常與負向測試通過 |
| M3 | E2E、無障礙、視覺檢查、build、文件 | `QA_RESULT.md` 逐項列出結果 |

M4 公開上線不在本次範圍。

## 測試表

| 層 | 位置 | 涵蓋 |
|---|---|---|
| Unit | `tests/unit` | 契約 fixtures、語意檢查、偏好選項、文字匯出、設定、限流（AT-04、08～12、19、21） |
| API integration | `tests/api` | 直接呼叫 route handler，AI 端以假 `fetch` 取代（AT-05～11、14～19、21、26） |
| Browser E2E | `tests/e2e` | production build，手機／平板／桌面，demo 與 live（接本機假 AI 伺服器）（AT-01～07、11～14、17、20、25、26） |
| 人工 | `QA_RESULT.md` | AT-24（需金鑰）、AT-27（需真人試用） |

## 假設

- 沒有 API key，live 只能用假 AI 伺服器驗證流程，AT-24 會標 SKIPPED。
- 本機／私有使用共用一個限流額度；公開前要改成共享儲存。
- 預設只聽 `127.0.0.1`；要用手機、平板連線測試時改用 `npm run start:lan`。
- 沒有金鑰時走提示詞流程，網站不收照片（0.2.0 起，見 D20、D21）；提示詞在真實 AI 上的效果需要人工驗收（AT-30）。
