# 衣見自己 StyleMe AI

上傳一張全身照、選幾個偏好，得到三套可以實際穿出門的搭配建議。手機與平板優先，繁體中文，不保存照片。

第一版 MVP，只供本機或私人測試。原始規格說明在 [docs/00-SPEC-README.md](docs/00-SPEC-README.md)，驗收結果在 [QA_RESULT.md](QA_RESULT.md)。

## 開始使用

需要 Node.js 20.9 以上。

```powershell
npm ci
npm run build
npm start
```

打開 <http://localhost:3000>。沒有任何設定時是示範模式。開發時改用 `npm run dev`。

### 用手機或平板測試

電腦與手機連同一個 Wi-Fi，把 `npm start` 換成：

```powershell
npm run start:lan
```

再用手機開 `http://<電腦的區網 IP>:3000`（`ipconfig` 查 IPv4）。Windows 防火牆詢問時，只允許私人網路。

這個連線是未加密的 http，同網路的其他裝置也能打開網站，所以只在自己信任的 Wi-Fi 使用，測完就關閉。http 連線下瀏覽器不提供自動複製，「複製」會改成跳出可選取的文字。

## 示範與真實分析

| | 示範 `demo`（預設） | 真實 `live` |
|---|---|---|
| 報告來源 | 固定範例，全程標示 | 這張照片與偏好 |
| 照片 | 可試選，只留在裝置上 | 同意並送出後，經本站伺服器傳給 AI 服務 |
| 費用 | 無 | 依 AI 服務計費 |

啟用真實分析：

1. 把 `.env.example` 複製成 `.env.local`（不會進 Git）。
2. 設 `APP_MODE=live`，填入 `OPENAI_API_KEY` 與 `OPENAI_MODEL`。模型要支援圖片輸入與 strict JSON schema。
3. 填 `AI_PROVIDER_DISPLAY_NAME` 與 `AI_PROVIDER_PRIVACY_URL`，網站會用它們告訴使用者照片交給誰。
4. 重新啟動。先在 AI 服務後台設好花費上限。

缺任何一項時，網站會顯示「尚未設定」；AI 失敗時顯示錯誤，不會拿示範報告代替。

## 架構

```text
瀏覽器：選照片 → 重新編碼 JPEG、去除 EXIF → 偏好 → 同意 → 送出
伺服器：模式 → 來源 → 限流 → 5 MiB 上限 → 同意與 schema → 圖片檢查並重新編碼
        → AI adapter → JSON Schema + 語意檢查 → 報告
```

- `app/`：頁面與三個 API；`components/`：介面；`lib/client`、`lib/server`、`lib/shared`：各端邏輯。
- `contracts/`：API 契約，也是伺服器驗證的唯一依據。
- 更換 AI 服務：實作 `lib/server/provider.ts` 的 `AnalysisProvider`，並在 `lib/server/config.ts` 加入設定。

沒有資料庫。照片、偏好與報告只在記憶體；伺服器紀錄只有隨機編號、結果代碼與耗時。

## 測試

```powershell
npx playwright install chromium webkit
npm run check
```

`check` 依序執行 lint、typecheck、單元與 API 測試、production build、瀏覽器測試。單獨執行 `npm run test:e2e` 前要先 build。測試用的假 AI 只在 `tests/` 裡，不會呼叫外部服務。

## 已知限制

- 沒有金鑰，**真實 AI 分析尚未驗收**；建議的內容品質、費用與速度都未知。
- 限流只在單一程序的記憶體，所有人共用 10 分鐘 3 次。
- 文字安全檢查以規則為主，無法攔下所有不當內容，需要人工抽查。
- 公開上線前還缺：HTTPS、登入或防濫用、跨主機限流、花費上限、營運者與正式隱私權政策、實機測試。完整清單見 [docs/05-SECURITY-PRIVACY.md](docs/05-SECURITY-PRIVACY.md) 第 3 節。
