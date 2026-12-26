# 規格包檢查紀錄
日期：2026-12-26

本次只產生規格文件及機器可讀契約，未開發或部署網站，也未呼叫真實影像分析 API。
- JSON 讀取：三份 Draft 2020-12 Schema 均通過 jsonschema Draft202012Validator.check_schema。
- 合法資料：偏好 fixture、示範報告 fixture、另外組裝的 needs_better_photo 回應及 error response 共四個合法例通過 schema 驗證（含 uuid/date-time format checker）。
- 12 項不合法例均被拒絕：no_preference 混選、自由文字超長、搭配數少於 3、服裝類型重複/缺鞋、洋裝混用上衣、undetermined 搭配 medium 信心、非法 HEX、limited 缺議題、demo 不足照片、補拍結果多餘欄位、報告含 photo 屬性、未知錯誤碼。
- OpenAPI YAML 通過解析；確認三個 endpoint 與外部 JSON Schema 引用檔存在。環境未安裝完整 OpenAPI validator，未宣稱已通過完整 OpenAPI 規範驗證。
- 確認需求 ID 與驗收案例文件齊備。Schema 不涵蓋全部語意檢查（例如估價上下限、品類文字、惡意內容）；需要 Codex 依 docs/04 及 docs/07 實作與測試。
