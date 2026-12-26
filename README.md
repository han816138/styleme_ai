# 衣見自己 StyleMe AI

選幾個偏好，網站幫你寫好提示詞；帶著它和全身照去問 Gemini、ChatGPT 等自己的 AI，得到三套搭配，再看三套穿上後的走秀動畫。不需要金鑰，照片不經過本站。手機與平板優先，繁體中文。

第一版 MVP，只供本機或私人測試。原始規格說明在 [docs/00-SPEC-README.md](docs/00-SPEC-README.md)，驗收結果在 [QA_RESULT.md](QA_RESULT.md)。

## 開始使用

需要 Node.js 20.9 以上。

```powershell
npm ci
npm run build
npm start
```

打開 <http://localhost:3000>。不用任何設定就能使用。開發時改用 `npm run dev`。

### 用手機或平板測試

電腦與手機連同一個 Wi-Fi，把 `npm start` 換成：

```powershell
npm run start:lan
```

再用手機開 `http://<電腦的區網 IP>:3000`（`ipconfig` 查 IPv4）。Windows 防火牆詢問時，只允許私人網路。

這個連線是未加密的 http，同網路的其他裝置也能打開網站，所以只在自己信任的 Wi-Fi 使用，測完就關閉。如果瀏覽器不允許自動複製，網站會顯示可以手動選取的文字。

## 線上靜態版

<https://han816138.github.io/styleme_ai/>

推送到 `main` 後，`.github/workflows/pages.yml` 會測試、建置並發布到 GitHub Pages。靜態版只有提示詞流程與示範報告，沒有 API，也不讀金鑰設定。

本機要輸出同一份檔案：`npm run build:static`，結果在 `out/`。在 Windows 上產生的 `out/` 只供測試，不要直接上傳：Next.js 會存錯部分檔名。

## 提示詞與站內分析

| | 提示詞（預設，`APP_MODE=demo`） | 站內分析（`APP_MODE=live`，目前隱藏） |
|---|---|---|
| 結果在哪裡看 | 使用者自己的 AI 對話 | 本站的報告頁 |
| 照片 | 使用者直接附給自己的 AI | 同意並送出後，經本站伺服器傳給 AI 服務 |
| 穿上後的走秀動畫 | 有，看該 AI 與帳號方案能否生成；Gemini 需要 Google AI 付費方案 | 沒有 |
| 結果檢查 | 無法檢查，每家 AI 不同 | 依契約與語意規則檢查 |
| 站方費用 | 無 | 依 AI 服務計費 |

提示詞內容在 `lib/shared/prompt.ts`。兩種模式都能看固定的示範報告。

想啟用站內分析時：

1. 把 `.env.example` 複製成 `.env.local`（不會進 Git）。
2. 設 `APP_MODE=live`，填入 `OPENAI_API_KEY` 與 `OPENAI_MODEL`。模型要支援圖片輸入與 strict JSON schema。
3. 填 `AI_PROVIDER_DISPLAY_NAME` 與 `AI_PROVIDER_PRIVACY_URL`，網站會用它們告訴使用者照片交給誰。
4. 重新啟動。先在 AI 服務後台設好花費上限。

缺任何一項時，網站會繼續使用提示詞流程，並註明站內分析尚未設定完成；AI 失敗時顯示錯誤，不會拿示範報告代替。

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

- **提示詞還沒在真實的 Gemini、ChatGPT、Claude 上驗收**；AI 可能不完全照規則回答，動畫也可能讓臉、體型或衣服走樣，或沒有把三套都做完。
- 沒有金鑰，站內分析尚未驗收；內容品質、費用與速度都未知。
- 限流只在單一程序的記憶體，所有人共用 10 分鐘 3 次。
- 文字安全檢查以規則為主，無法攔下所有不當內容，需要人工抽查。
- 公開上線前還缺：HTTPS、登入或防濫用、跨主機限流、花費上限、營運者與正式隱私權政策、實機測試。完整清單見 [docs/05-SECURITY-PRIVACY.md](docs/05-SECURITY-PRIVACY.md) 第 3 節。
