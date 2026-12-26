# 衣見自己 StyleMe AI — Codex 開發規格包
版本：v1.0｜2026-12-26｜語系：繁體中文（台灣）

## 產品一句話
上傳一張穿著完整衣物的全身照片，搭配少量風格與場合偏好，AI 給出具體、友善、可實際執行的個人穿搭方案，讓使用者更容易找到適合自己的風格。

本規格是產品需求與開發交付契約，不是已完成的程式。命名、技術選型、範圍、預算級距皆為建議決策，可由產品擁有者調整。參考使用者提供的日本女性透過 AI 建議改變穿衣風格的社群貼文截圖；不將貼文的流量、成果或骨架分類視為科學證據，不複製原貼文的內容、照片或品牌識別。

## 交給 Codex 的方法
1. 解壓縮完整 ZIP；建立新 Git 專案，將本資料夾內容放在專案根目錄。
2. 確認根目錄包含 `AGENTS.md`、`CODEX_START.md`、`docs/`、`contracts/`、`examples/`。
3. 在 Codex 開啟該專案，貼上 `CODEX_START.md` 的完整內容，讓 Codex 先閱讀規格、建立開發計畫並按里程碑實作。
4. 本地 MVP 不需建立真實帳戶即可做 DEMO；真正影像分析須另外配置合法 AI API 服務的金鑰、模型名稱及用量。不得把金鑰貼到聊天、Git 或提交到前端。
5. 執行測試與驗收後才適合公開；第一階段預設本機或私有測試。公開發布、付款或建立外部帳號需另外確認。

## 檔案導覽
| 檔案 | 用途 |
|---|---|
| AGENTS.md | Codex 必讀開發與安全規則 |
| CODEX_START.md | 第一次交付 Codex 的完整啟動指令 |
| docs/01-PRD.md | 商業目標、用戶、範圍與詳細需求 |
| docs/02-UX-UI.md | 頁面、流程、互動、文案與視覺規範 |
| docs/03-TECH-ARCHITECTURE.md | 架構、選型、API 與資料生命週期 |
| docs/04-AI-STYLE-ENGINE.md | AI 提示詞、骨架與色彩邏輯、品質規則 |
| docs/05-SECURITY-PRIVACY.md | 隱私、上傳與安全基線 |
| docs/06-DELIVERY-ROADMAP.md | 里程碑、擴充、成本與上線關卡 |
| docs/07-ACCEPTANCE-TESTS.md | 驗收與功能/負向/隱私測試 |
| docs/08-DECISION-LOG.md | 假設、未決事項與範圍變更 |
| contracts/analysis-request.schema.json | 分析表單 JSON Schema（multipart 內 preferences） |
| contracts/analysis-response.schema.json | 成功報告 JSON Schema |
| contracts/error-response.schema.json | 統一錯誤 JSON Schema |
| contracts/openapi.yaml | HTTP API 規格 |
| examples/analysis-request.json | 可用的表單測試範例 |
| examples/analysis-response.json | 明確標記的示範報告，不是照片分析結果 |
| SPEC_QA.md | 本次規格包驗證紀錄及限制 |

## 規格優先順序
產品擁有者新指示 > AGENTS.md 安全/工程要求 > PRD 的 MVP 範圍 > API JSON Schema 與 OpenAPI > UX/AI/測試等細節。衝突時記錄至 decision log，先保護隱私、功能誠信與可驗收性；不要默默改動契約。
