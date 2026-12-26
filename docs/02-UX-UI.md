# 02 — UX/UI 規格
## 1. 視覺定位
現代日系生活風格 × 實用性。不是購物商城、身體測量儀器或診斷工具，而是清楚、溫暖、可信任的私人顧問。
建議色票：背景 #F7F7F4、卡片 #FFFFFF、主文字 #252A26、次文字 #586259、品牌深綠 #344E41、柔和綠 #E4ECE6、警示 #9A3412、邊框 #D9DEDA。文字與互動顏色實測 WCAG AA 對比；上方色票僅起始值。
字體：系統字型 / Noto Sans TC（可使用系統 fallback，避免必須遠端下載）。內文 16px 起，標題 24–36px；觸控尺寸至少 44×44px；主要操作使用具體動詞。色票與標籤同時顯示色名，不只用顏色。無不必要動態、裝飾數字、品牌徽章或大段重複文案。使用原創視覺；禁止取用案例的照片、商標或介面。
手機單欄；≥768px 可左右雙欄；桌面內容最大 1120px。圖像容器 object-fit: contain 不裁掉全身；保持比例，支援 portrait/landscape。不要將照片作背景或自動傳出。若採示意圖，標示「示意」，不冒充使用者實際換裝照。

## 2. 資訊架構與狀態
單頁互動 app `/`，首頁 → 上傳/偏好 → 分析中 → 報告（同頁 state，不把照片或表單放 URL）。`/privacy` 為靜態資料處理說明。模式來自 GET /api/status；DEMO 入口可在任何模式獨立使用。更新頁面或離開會遺失資料，應於結果匯出旁提醒。
狀態：
- landing：分辨 live / demo / unavailable（顯示當前模式，不顯示金鑰）
- editing：無照片 / 正在預處理 / 照片不合規 / 已選合規照片；偏好與 consent 可調整。
- analyzing：鎖定送出、真實資料處理說明、從等待畫面可以取消；無虛構進度。
- complete：live normal 或 demo normal。
- needs-photo：live quality insufficient，顯示補拍指引，不呈現完整報告。
- error：以非技術文案報告錯誤，保留本次暫時編輯資料，提供重試或切到示範。
- reset：清除 blob、Data URL/URL、報告、偏好、consent、aborts、暫時錯誤，返回 landing；若有輸出資料須使用者確認。

狀態轉移：landing→editing；landing→demo complete；editing→analyzing（各項驗證通過）；analyzing→complete/needs-photo/error/editing（取消）；complete→editing 或 reset；needs-photo→editing；錯誤→editing/重試/demo。舊請求不得覆蓋最新 state（request token + AbortController）。暫時結果不要放 localStorage、sessionStorage 或 URL。

## 3. 畫面規格
### A. 首頁
頁首文字 logo「衣見自己」，右側「隱私說明」。主標：「找到適合你的穿搭方向」；副標：「上傳全身照與簡單偏好，取得可實際穿出門的三套搭配建議。」主 CTA「開始穿搭分析」在 live 可用；DEMO/未配置則「看示範報告」優先；另有「了解照片如何使用」。
拍照指引卡：一人、合適衣著、拍到全身、光線均勻、避免遮擋；可遮臉，不要求拍攝特定姿勢。照片不完整時仍可嘗試，但可能需重拍。頁尾「不是身形診斷或購物平台」，不吹捧精準度。
### B. 上傳與偏好
桌面左預覽、右表單；手機由上而下。
- 「從相簿選擇」使用 file input accept image/jpeg,image/png,image/webp；另一個「拍照」可使用 capture=environment 的 input（依 OS 支援），保留相簿選項。拖放為額外方便，不能是唯一方法。
- 上傳前需告知格式與原檔 10 MiB 上限、暫存原則。選檔即本機處理，尚未提交至外部服務。處理中不可開始分析。
- 預覽保留原始比例，顯示「重新選擇」與「移除」。EXIF 方向需正確；圖片小、多人、裁切等只有在可確認時提醒。HEIC 顯示「此格式目前不支援，請在相簿轉存 JPG 或用相機相容格式重新拍照」。
- 偏好依 request schema 枚舉；預設 no_preference。場合單選、風格最多 3 項（no_preference 單獨）、版型單選、季節單選、預算單選、目標最多 2 項（no_preference 單獨）、自由文字最多 200 Unicode code points。顯示 NT$ 級距、鼓勵選衣櫃優先。允許所有欄位不指定。
- 照片旁文字「只在這次分析使用。送出後由 AI 服務處理，該服務自身的資料保留政策可能不同。請確認圖片是你本人或已取得照片中人物同意。」同意 checkbox 未預勾：「我已了解並同意本次照片及偏好送往 AI 服務以產生穿搭建議。」顯示有效隱私政策版本。
- CTA「開始 AI 分析」只有模式 live、照片合規、表單合法、同意完成才可用。按鍵下顯示不可用原因；檔案不合規時退回選檔。DEMO 模式只提供「看示範報告」，可不用照片，避免看似照片導致示範結果。
### C. 分析中
標題「正在整理你的穿搭建議」。次行「依照片品質與偏好產生搭配；可能需要數十秒。」使用 indeterminate spinner/進度樣式，aria-live=polite。提供「取消等待」；提示可能已送達 AI，不能保證取消外部處理。不製造分析步驟完成的假狀態。
### D. 報告
頂部 mode + context：「AI 參考建議」或醒目的「示範報告｜固定假資料，與你的照片無關」。標題與 summary；照片可選擇折疊（本機暫存），不得在示範混用個人照片。
1. 照片品質與限制（文字），當輸出需要重拍，只顯示 quality 和補拍提示，正常報告區段隱藏。
2. 可見觀察（2–5 項）與可執行調整（2–5 項）。平衡現有穿法、可嘗試的版型，不批評身體。
3. 骨架風格參考卡：主要參考型態、信心、依據、限制；mixed/undetermined 顯示「多種剪裁都可試穿」，不要分數圖、診斷章或百分比。
4. 推薦配色色票 3–5：色名、適用部位及搭配說明，若不確定，標明非個人色彩診斷。
5. 3 套完整搭配：情境、風格、上/下或洋裝、鞋、配件、穿法、理由、替代方案。行動置頂「先從衣櫃找相近單品」；拒絕確定身形矯正宣稱。
6. 3–6 個單品清單：名稱、版型、色彩、目的、搜尋詞、估計價帶/不確定標示；「複製搜尋詞」。不展示假商品縮圖或購買連結。
7. 注意事項與「看示範/修改偏好/重新分析/複製報告/下載文字/清除本次資料」依模式調整。示範不提供個人照片導向的措辭。匯出僅文字，檔名 styleme-report.txt；demo 匯出內容首行標示示範。
### E. 隱私
說明業者 (公開上線前填妥真實資料)、收集資料、用途、暫存、不持久化、雲端 AI 處理、可能保留政策、清除功能、服務模式與聯絡方式。實際 provider 未確定則清楚說明尚未設定；live 模式需設定並顯示實際服務名稱與隱私連結。
### F. 錯誤和需補拍文案
- 415/400：「目前支援 JPG、PNG、WebP；請重新選擇照片。」
- 413：「照片檔案或畫素過大，請選擇較小的圖片。」
- CONSENT_REQUIRED：「請先閱讀並同意本次 AI 處理。」
- NEEDS_BETTER_PHOTO（成功回應的狀態）：「這張照片不足以提供可靠的全身搭配參考，你可以試著……」
- MODE_UNAVAILABLE / PROVIDER_NOT_CONFIGURED：「真實 AI 分析尚未設定。你仍可查看示範報告。」
- 429：「分析次數暫時達上限，請稍後再試。」
- 504：「AI 尚未完成本次分析。你可以稍後重試。」
- 502：「AI 回傳未能通過驗證，這次未產生報告。請稍後重試。」
所有錯誤禁止展示原始 API payload、stack trace 或 key。

## 4. 繁中文案與選項對照
| 欄位 | enum 對照 |
|---|---|
| occasion | daily 日常 / work 通勤職場 / date 約會聚餐 / formal 正式 / travel 旅行 / no_preference 不指定 |
| styles | minimal 簡約 / japanese 日系 / korean 韓系 / elegant 優雅 / street 街頭 / classic 經典 / sporty 運動休閒 / creative 個性 / no_preference 不指定 |
| fit | relaxed 寬鬆舒適 / regular 適中 / structured 俐落挺版 / no_preference 不指定 |
| season | spring_summer 春夏 / autumn_winter 秋冬 / all_season 四季 / no_preference 不指定 |
| budget | closet_first 優先使用現有衣物 / under_1500 新購總預算 NT$1,500 以下 / 1500_3000 NT$1,500–3,000 / 3000_6000 NT$3,000–6,000 / above_6000 NT$6,000 以上 / no_preference 不指定 |
| goals | comfort 好活動 / polish 整體俐落 / color 色彩搭配 / balance 視覺比例 / explore 嘗試新風格 / no_preference 不指定 |
| styleFramework.primary | straight 直線型參考 / wave 波浪型參考 / natural 自然型參考 / mixed 混合參考 / undetermined 暫不分類 |
| styleFramework.confidence | low 低 / medium 中；不使用高信心或數字信心 |
| photoQuality.status | usable 可用 / limited 有限制 / insufficient 不足 |

## 5. 無障礙測試
Tab/Shift-Tab 焦點明顯且順序合理，File input 有 label，檔錯誤綁 aria-describedby，disabled CTA 原因可閱讀，通知給 aria-live，不以 hover 為唯一入口。使用 prefers-reduced-motion。色票具文字。匯出純文字備援（Clipboard API 失敗則提供可選取文字區）。行動 360px、390px、768px、1280px 檢查，所有按鈕有名稱。
