# 06 — 交付路線圖、部署與營運
## 1. 分階段里程碑
| 里程碑 | 實作 | 驗收 |
|---|---|---|
| M0 起步 | 確認 Git、需求 ID、架構/依賴、lockfile、.env.example、schema validators、模式設定；建立 plan | 安裝/build 基線可重現；fixtures 經 schema validation |
| M1 UI + Demo | 首頁、上傳/預覽/移除、偏好、consent、示範報告、複製與下載、重置、隱私、響應式 | 不需 key，demo 不傳圖片，不冒充 live；360px 與桌面完成流程 |
| M2 真實 AI | API status/demo/analyze、嚴格輸入與圖片處理、adapter、prompt、輸出/語意驗證、限流、錯誤 | mock integration 及負向測試全過；配置真實服務時另外取得 live report，沒有 key 則未驗收 live |
| M3 QA/MVP | accessibility、弱網/超時、重試、重置、logger/secrets 檢查；完整 README、tests、build | docs/07 驗收表、實際測試結果、未完成事項；可本機/私有試用 |
| M4 上線準備（非 MVP） | 隱私條款、業者、auth/共享限流/費用、監控、真人照片處理政策、真實裝置 | docs/05 公開 Gate 全部滿足且產品擁有者授權 |

## 2. 後續產品藍圖（不是第一版承諾）
- Phase 2A：AI 虛擬試穿/改造示意。獨立 image generation/edit adapter，必須取得本次生成同意、區分合成/真實照片、盡量維持人物身分與體形、不美化或改變外貌、不得聲稱真實尺寸/合身效果；可選遮臉；預設不留存，生成耗時/單次費用單獨揭露，安全檢核及失敗重試。需另定 API schema、品質 rubric、測試與費用。
- Phase 2B：智慧衣櫃、喜愛搭配與前後紀錄。先新增登入、每人資料隔離、授權、物件存儲、加密、持有期限、可下載與刪除、資料庫 migration、真正持久化同意。此時才規劃 users/wardrobe_items/reports/photo_assets/outfit_favorites；不可把相片存進主資料庫的任意長欄位。明示歷史與記憶體模式的差異。
- Phase 3：電商與天氣。商品資料必須透過授權來源取得，具價格/幣別/來源/查詢時間、缺貨/過期處理、聯盟連結明示；不偽造零售商。天氣使用城市/使用者選擇的位置，不需精確街道地址；取得明示權限。新增場合、髮型配件等可由本人選擇。
- Phase 4：正式 SaaS。免費/付費模型需由成本與留存資料決策，付款/退費、隱私、客服、流量與 abuse 定義。營收假說：免費示範、有限免費分析/付費報告、試穿點數、選購合作；不承諾價格或獲利。

## 3. 成本模型與估算方法
不在本規格提供未核實模型單價或開工費。實測後記錄：
月 AI 成本＝真實分析次數 ×（每次圖像輸入及文字 input/output 實際 API 費用）＋選用圖片生成次數 × 生成費用＋失敗/重試成本。
月總成本＝AI 成本＋主機＋儲存（MVP 無持久影像）＋後續 auth/DB/監控＋金流/其他服務。
以 provider 的最新官方價格與使用紀錄核算；使用者自主配置額度及設定硬上限。DEMO 無 AI 費用；部署/網路仍可能有平台成本。本地 live 尚未核實費用。推薦先小規模試用（5 人），確認成本與可執行性後再擴張。

## 4. 實際交付要求
- Git 工作區中的功能程式碼、lockfile、.env.example、原規格、實作 plan、開發 README、CHANGELOG、單元與 E2E 測試。
- 啟動方式需可直接操作，例如 npm ci / npm run dev（依實際 package manager 適配）、localhost URL、demo/live env 設定。
- 可重現 production build；不得僅提供影片、假畫面或設計圖。
- 開發者交付實際測試輸出及未通過原因；不要為了達到驗收而測試假裝配置成功。
- 列公開上線差距，產品擁有者自行決定部署地/外部服務/成本與是否加入會員。
