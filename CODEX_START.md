# Codex 專案啟動指令（直接貼到 Codex）

你是 StyleMe AI 專案的資深全端工程師與產品設計師。請在目前 Git 專案內開發「衣見自己 StyleMe AI」：使用者上傳穿著完整衣物的全身照片，填寫場合、風格、預算等偏好，獲得尊重個人身形、不做醫療或敏感特徵推斷的個人穿搭分析、3 套搭配及可直接搜尋的購物清單。

請依序執行：

1. 閱讀根目錄 README.md、AGENTS.md、docs/01-PRD.md 至 docs/08-DECISION-LOG.md、contracts/、examples/，確認所有 MVP 必做需求和非目標。查看 Git 狀態及現有專案結構，不覆蓋既有工作。
2. 先產生 IMPLEMENTATION_PLAN.md（列出檔案、架構、依賴、需求 ID、測試表、里程碑與必要假設）。如為空專案，使用規格中的推薦 Next.js + TypeScript App Router；若已有框架，在不改契約的前提下適配。除真正會影響範圍、成本或資料安全的決策外，不要等待逐項確認。
3. 建立可執行的本機 MVP（不要僅給設計稿）：
   - 手機優先台灣繁體中文 UI：影像上傳/拍照、預覽、移除/重選、偏好表單、照片用途與 AI 處理同意、分析狀態、3 套搭配、配色、單品搜尋詞、結果複製與文字下載、重新分析及重置。
   - 依 OpenAPI 與 JSON Schema 實作 POST /api/analyze、GET /api/status、GET /api/demo；分析端點只在 live mode 可用。
   - 做伺服器圖像格式/尺寸/位元組上限驗證、正規化、清除 metadata、輸入/輸出 schema 驗證及錯誤處理；所有運算暫時留在記憶體，禁止照片持久化與含影像日誌。
   - 建置 AI provider adapter，依 docs/04 的完整系統提示詞與規格呼叫可辨識圖片、支援結構化 JSON 的模型。API key 只於伺服器環境變數；沒有 key 或無法檢驗時顯示明確錯誤，不假裝分析成功。
   - DEMO 模式需顯示固定範例、不送照片、不消耗 AI 額度、不聲稱個人分析。即使 DEMO 上傳相片，也不得使範例看起來來自相片；測試範例可完全不用上傳。真實模式與示範模式區分清楚。
4. 逐階段建立 unit、integration、API contract、browser E2E 測試，覆蓋正常流程與負向情境。驗證 ZIP 中 fixtures 符合 JSON Schema。完成 lint、typecheck、test、production build；可行則使用瀏覽器檢查手機與桌面。
5. 更新專案 README、.env.example（空白秘密）、CHANGELOG.md，附本機啟動與切換 DEMO/live 的方式、架構圖或文字說明、未通過的測試與已知限制。
6. 交付時依 docs/07 的驗收表列出完成/未完成；無 API key 不等於 live 測試通過。先讓本機或私有測試環境可操作；不要公開部署、購買服務、填寫 API key 或建立使用者帳號。未經產品擁有者確認不得導入照片持久儲存、外部商品 API、真人換裝、登入或付款。

請直接開始閱讀、規劃與實作，不要只重述規格。先完成 MVP，再提出 Phase 2 建議；如需要改動需求或 API 契約，說明理由並記錄 decision log。
