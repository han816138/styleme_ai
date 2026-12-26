import type { Metadata } from "next";
import Link from "next/link";
import { getPageStatus } from "@/lib/server/config";

export const metadata: Metadata = { title: "隱私說明｜衣見自己 StyleMe AI" };

export default async function Privacy() {
  const isStatic = process.env.STATIC_EXPORT === "1";
  const status = await getPageStatus();
  return (
    <main className="prose">
      <h1>隱私說明</h1>
      <p className="hint">版本 {status.consentPolicyVersion}。這是測試版的資料處理說明，不是正式隱私權政策。</p>

      <h2>目前的服務模式</h2>
      {status.mode === "live" ? (
        <p>
          真實 AI 分析已啟用，由 {status.providerName} 處理照片與偏好。對方如何保存資料，請看
          <a href={status.providerPrivacyUrl ?? undefined} target="_blank" rel="noreferrer">{status.providerName} 隱私政策</a>。
        </p>
      ) : (
        <p>提示詞模式。本站沒有連接 AI 服務，只幫你把偏好寫成提示詞；你再帶著提示詞和照片，去問自己選的 AI。</p>
      )}

      <h2>我們使用哪些資料</h2>
      <ul>
        {status.mode === "live" && <li>照片：只用來看這一次的服裝與搭配。</li>}
        <li>偏好：場合、風格、版型、季節、預算、目標，以及你自己填寫的需求。</li>
        <li>不需要姓名、生日、帳號或地址，也不辨識臉部或身分。</li>
      </ul>

      <h2>照片會經過哪裡</h2>
      {status.mode === "live" ? (
        <ol>
          <li>選好照片後，先在你的裝置上縮小並重新存成 JPG，移除拍攝地點等附加資訊。</li>
          <li>勾選同意並按下「開始 AI 分析」後，才會送到本站伺服器。</li>
          <li>伺服器在記憶體中檢查並再次處理，接著送往 AI 服務。處理結束後不保留。</li>
        </ol>
      ) : (
        <>
          <p>照片不會經過本站。偏好和提示詞只在你的瀏覽器裡產生，也不會送到我們的伺服器。</p>
          <p>你把照片附給 Gemini、ChatGPT、Claude 或其他 AI 後，由該服務依它的隱私政策保存和使用，可能包括用來改進模型。附上照片前，請先看過它的隱私設定。手機照片可能含有拍攝地點，介意的話先截圖再附上。</p>
        </>
      )}

      <h2>我們不保存什麼</h2>
      <p>本站沒有資料庫，不保存照片、偏好或報告，也沒有使用追蹤或廣告工具。{!isStatic && "伺服器紀錄只有隨機編號、結果代碼與花費時間。"}</p>
      {isStatic && (
        <p>
          本站放在 GitHub Pages。你造訪時，GitHub 可能會記錄 IP 位址等連線資料，請看
          <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noreferrer">GitHub 隱私聲明</a>。
        </p>
      )}
      <p>AI 服務可能依自己的政策保留資料。按下「取消等待」或「清除本次資料」，都無法收回 AI 服務已經收到的內容。</p>

      <h2>怎麼清除</h2>
      <p>按「清除本次資料」、重新整理或關閉頁面，照片與報告就會從瀏覽器記憶體消失。你自己下載的文字檔需要自行刪除。</p>

      <h2>適用對象</h2>
      <p>本服務供成年人使用。請只上傳自己的照片，或已取得照片中人物同意的照片。</p>

      <h2>業者與聯絡方式</h2>
      {isStatic ? (
        <p>
          這是個人製作的測試專案，不是公司服務。問題或建議請到
          <a href="https://github.com/han816138/styleme_ai/issues" target="_blank" rel="noreferrer">GitHub 專案頁</a>
          提出。那裡是公開的，請不要貼上照片或個人資料。
        </p>
      ) : (
        <p>目前僅供私人測試，尚未填寫營運者資料；公開上線前會補上。</p>
      )}

      <p><Link href="/" className="button secondary">回到首頁</Link></p>
    </main>
  );
}
