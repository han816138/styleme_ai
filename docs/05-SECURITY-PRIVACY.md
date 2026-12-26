# 05 — 安全、隱私與公開上線基線
本文件是工程規格，不是正式隱私政策或法律意見。公開營運前，需確認實際業者、AI provider、地區、保存政策與適用法令（含台灣個資相關要求），讓法務/隱私顧問審閱。

## 1. 資料最少化
| 資料 | 使用 | 生命週期 |
|---|---|---|
| 照片 | 當次服裝視覺分析 | browser memory → 正規化 image buffer → server memory → 經同意的 AI processor；不保存至任何 DB/檔案/R2/localStorage/Cache；finally 釋放引用，重置 revoke URL。 |
| 偏好 | 搭配個人化 | browser/server memory；無帳號/姓名/精確地址/生日需要；report/匯出只包含必要文字。 |
| consent | 確認已知本次處理 | 每次在 client checkbox、server 驗證 true/version；MVP 不儲存歷史收據，正式公開需審閱是否另有紀錄需求。 |
| 報告 | 瀏覽與使用者自行複製/下載 | memory；只在使用者主動下載時產生本機文字檔。 |
| request ID、耗時、HTTP error code | debug/維運 | 允許最少無內容 telemetry；MVP 僅必要 debug，禁止 raw bodies、照片、token、完整 IP、敏感偏好、model raw output。正式保存期限另規劃。 |

「不保存」指 StyleMe app 不設持久相片/報告存放；不能承諾第三方保存為零，應查明並披露 provider 保留、傳輸/處理區域、資料訓練與刪除選項。即使按清除、取消等待，也不能保證第三方已收到的資料可撤回。不得宣稱已驗證未實證的政策。

## 2. 安全 threat model
| 風險 | 必做防禦 |
|---|---|
| 大檔/解碼炸彈/偽裝圖片 | 客端及 server 校驗位元組上限、magic、真正 decode、像素限制（≤20MP）、靜態圖、re-encode strip metadata；不接受 SVG、GIF、HEIC、任意 URL 或多圖。限制實際 HTTP body ≤5 MiB。 |
| EXIF 外洩 | 瀏覽器正規化、伺服器二次處理，測試 metadata 移除方向修正；不保留原檔、檔名或 GPS。 |
| XSS / prompt injection | escape 文字，禁止 dangerouslySetInnerHTML/Markdown render model data，不產生可點連結；schema + semantic validation；不可信圖片文字與自由文字不當指令。 |
| Key 外洩 | server env / secret store、server-only、.gitignore、build bundle/error/log 檢查；不提供任何「輸入 API key」網站欄位。 |
| 資料在 logs/caches 留存 | No-store、禁 API request/response body 記錄、禁 analytics/session replay、無 third-party pixels，避免放入 query/URL；部署時查 host logging/CDN。 |
| 濫用、費用、CSRF | 不跨站允許，檢查 Origin/Host；production HTTPS，同源；限流/併發/逾時；不做自動重試、明確分析動作、server quota。私有 MVP limiter 不足公開多 instance。 |
| SSRF | 不可輸入 URL 或讓 server fetch 用戶地址；AI endpoint 來自可信固定設定，非資料欄位。 |
| 冒充 live 結果 | mode envelope server 控制；DEMO fixture 明示、獨立入口、無照片傳輸；provider 未設定/失敗回錯誤。 |
| 模型錯判／身體羞辱 | 固定系統提示詞、可信 schema、品質限制、禁止敏感推斷/減重、人工 rubrics、多樣案例。 |
| 快速重複操作 | client disabled submit + per-client concurrency、AbortSignal、忽略舊回應；重設狀態清除同意與暫時資料。 |

## 3. 公開部署 Gate（MVP 默認不發布）
以下皆為公開上線的前置條件，不得把私有本機測試當公開 production-ready：
1. 使用者明確同意公開、預算及雲端 provider；有效業者聯絡/隱私文字、provider 實際政策/處理區域查核。
2. TLS、嚴格 CSP（以實際 app 依賴調整，允許自身 blob: 圖片預覽，避免任意 third-party scripts）、X-Content-Type-Options nosniff、frame-ancestors none 或同源、Referrer-Policy no-referrer 或 strict-origin、合理 Permissions-Policy。
3. 真正跨 instance rate limit、每人每日額度、hard spending limit/usage alerts、濫用防護、登入或可靠 CAPTCHA/訪客限制；未建置則只限受邀私有環境。
4. 照片/報告不會因 hosting logs/cache 被留存；測試 uploads、purge、server secrets、tracing redaction、failure logging。
5. 真人圖片處理條款、適用成年人與第三人授權、刪除／聯絡流程；若日後留存照片另做資料治理、權限、保存期限與 user deletion。
6. 進行 live API 測試、可用性測試、安全審閱、瀏覽器設備測試；有事故處理、費用停止策略、key rotation、服務關閉開關。
