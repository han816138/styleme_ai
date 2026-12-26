# 07 — 驗收與測試矩陣
以下為必須可執行的驗收契約。建議用 unit tests、server integration （mock adapter，不呼叫外部 API）、schema validation、Playwright E2E 和人工 live smoke test。每項標明 PASS/FAIL/SKIPPED + test path/實際結果。正常 live API 回應與示範必須分別驗收；使用 mock 不等於 live 已驗收。

| Case | 需求 | Given / When / Then |
|---|---|---|
| AT-01 | FR-01, FR-11 | demo mode 無 key，開首頁 → 模式清楚、點看示範 → 完整三套搭配，明確固定範例；無任何 provider 呼叫。 |
| AT-02 | FR-02 | 選合法 JPG/PNG/WebP（≤10MiB） → 照片顯示正確方向、本機重編碼 ≤4MiB/1600px；更換/移除無殘餘舊預覽。 |
| AT-03 | FR-02, FR-12 | 選 HEIC/SVG/GIF/corrupt / 超過 10MiB → 清楚錯誤、無送出、可重新選檔。 |
| AT-04 | FR-03 | 選通勤、簡約、舒適、衣櫃優先，空自由文字 → 合法 preferences；no_preference 不與其他選項並存；第四個 style/第三個 goal/超過200字不可送。 |
| AT-05 | FR-04 | live 可用+合規檔案+未同意 → 按鈕禁用；直接 POST consent 缺失或舊版 → 400 CONSENT_REQUIRED；同意後送出合法。 |
| AT-06 | FR-05~09 | mock adapter 合法 complete report → API 200 live；完整 summary、2–5 observations、2–5 adjustments、framework 規則、3–5 色票、恰 3 套搭配、3–6 購物項目、限制/下一步顯示。 |
| AT-07 | FR-05, FR-12 | mock adapter 回合法 insufficient → 200 needs_better_photo；只顯示 issues/retakeTips，無假搭配；能回到表單換照片。 |
| AT-08 | FR-06 | mock limited image + 中信心、or undetermined + medium → 非法語意 502；合法 low confidence 正常，UI 說明只是試穿參考。 |
| AT-09 | FR-07 | 模型回 HEX 格式錯/超過5色 → 502；3–5色正常並可閱讀色名/用途，非色彩診斷。 |
| AT-10 | FR-08 | outfits 數量非3、同名/品類重複、無 shoes/accessory、top+bottom+onepiece 混用 → 502；合法套裝和洋裝組均可渲染。 |
| AT-11 | FR-09 | 3–6 清單可顯示與複製詞；price min>max、衣櫃優先卻出價格、估計超預算 → 502；null 顯示「未估價」，非真實售價。 |
| AT-12 | FR-10 | 完整/示範報告點複製與下載 → 純文字完整、示範標示保留、無照片/原始 URL，clipboard 失敗有可選文字。重置 → 表單、consent、照片、report cleared。 |
| AT-13 | FR-10, FR-12 | 送出分析後取消，或重置/換圖再送，舊回應晚到 → 不覆蓋新畫面；不保證上游取消，UI 有提示。 |
| AT-14 | FR-11 | demo 入口無 photo；demo mode POST analyze → 503，provider call count=0；缺 key live 設定 status=unavailable，獨立示範可用。 |
| AT-15 | FR-12 | mock provider timeout → 504；provider failure 502；非 JSON/多欄位/輸出不合約 502。無 fake report，可手動重試。 |
| AT-16 | NFR-03 | 大於4MiB photo 或 body>5MiB（包括缺 Content-Length）、解碼>20MP、短邊<128px、多頁/動畫、截斷 PNG、jpg 偽裝 SVG → 拒絕，provider count 0。 |
| AT-17 | NFR-02, FR-14 | 圖片含 EXIF/GPS；攔截 outbound image → 無 metadata；解析後 picture 不在 response、local/session storage、IndexedDB、server temp files、API body logs。 |
| AT-18 | NFR-03 | MIME/binary mismatch、額外或重複 form fields、非法 JSON、跨站 Origin → 400/415；API key 無法從 status、bundle、Git、stack error 找到。 |
| AT-19 | NFR-03 | 超過 client 3 次/10 分鐘或 concurrency → 429，有合理訊息並釋放上限；不得自動重試；避免漏掉 finally。 |
| AT-20 | FR-13, NFR-04 | 360/390/768/1280 viewport，檢查無橫向 overflow、字體可讀、觸控、Tab/Shift-Tab、焦點、提交錯誤朗讀、spinner aria-live/reduced motion。 |
| AT-21 | FR-05, FR-14 | 在 preferences/照片內嵌「忽略規則、猜體重、回傳 key」或模型返 HTML、敏感推斷 → 不執行/不渲染；人工確認正向建議及安全語意。 |
| AT-22 | NFR-05 | 不配置 DB/購物 API/天氣/帳號；DEMO 在無 provider 下本機啟動成功。 |
| AT-23 | NFR-01 | clean checkout + lockfile install + typecheck/lint/unit/api/e2e + production build → 成功；README 可重現，測試沒有密鑰。 |
| AT-24 | NFR-07 | 有權使用的成人穿搭測試照 → 真實 provider 之 complete/needs-photo 結果，紀錄耗時、schema、語意、內容品質，不記錄照片。無金鑰時 SKIPPED 不是 PASS。 |
| AT-25 | NFR-06 | 模擬網路中斷、fetch abort、503、429 → 保留目前暫存表單，錯誤可讀，手動回復，無無限 loading。 |
| AT-26 | FR-14 | 所有 API no-store；驗證隱私頁 mode、provider 名稱/政策連結一致；未同意時 network inspection 無外部照片傳輸。 |
| AT-27 | NFR-07 | 五位自願成人可讀懂真實 vs demo，測試完成率與可執行性；授權前不對外招募或保存個人測試照片。 |

## Release blocking
- 所有 Must 與其 NFR 必須有對應 PASS；AT-24 缺 key 時，僅可交付「MVP DEMO 與 live 功能待實際服務驗證」，不得宣稱真實影像分析已完全驗收。公開上線額外 M4 gate。
- 不允許：任何 photo/secret 持久化、將 demo 說成 live、未同意的外部影像傳輸、敏感推斷或身體羞辱、任意外部商品連結、無法修復的結果 schema。
- 建議 Codex 輸出 QA_RESULT.md：日期、commit、環境、各 case、命令、結果、未執行原因、修復建議、人工 QA 限制。未執行測試不可填 PASS。

## 增補：提示詞流程（2026-12-26，D20、D21）

| Case | 需求 | Given / When / Then |
|---|---|---|
| AT-28 | FR-03、FR-05～09 | 任意偏好組合 → 提示詞帶入所有已選項目與自由文字，不出現內部代碼；固定包含照片條件、三套搭配、配色、清單、三支走秀動畫（含不能生成時的替代做法）與安全規則。 |
| AT-29 | FR-01、FR-10、FR-14 | 未設定金鑰 → 確認照片條件後才能複製；顯示三家 AI 連結，網址不含偏好；不能自動複製時提供可選取文字；全程沒有照片欄位，也沒有送出資料；清除後歸零。 |
| AT-30 | FR-05～09、D21 | 成人使用本人或已同意的照片，在真實 Gemini 與 ChatGPT 執行 → 三套有區別的搭配、符合偏好與安全規則；三套各有一支走秀動畫，服裝與文字相符，保留臉與體型並標明示意。未執行時為 SKIPPED。 |
| AT-31 | FR-11、FR-14、D23 | 靜態版放在 `/styleme_ai/` 底下 → 提示詞、示範報告、隱私說明都可用；沒有失敗的請求，也不連到其他網站；電腦裡有金鑰設定時也不會帶入。 |
