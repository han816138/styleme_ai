"use client";

import { useState } from "react";
import { copyText } from "@/lib/client/copy";

const AI_LINKS = [
  ["Gemini", "https://gemini.google.com/app"],
  ["ChatGPT", "https://chatgpt.com/"],
  ["Claude", "https://claude.ai/new"],
] as const;

export function PromptHandoff({ prompt, initiallyCopied }: { prompt: string; initiallyCopied: boolean }) {
  const [copied, setCopied] = useState(initiallyCopied);
  const [notice, setNotice] = useState("");

  async function copyAgain() {
    const ok = await copyText(prompt);
    setCopied(ok);
    setNotice(ok ? "已複製提示詞" : "");
  }

  return (
    <>
      <h1 tabIndex={-1}>{copied ? "提示詞已複製" : "提示詞準備好了"}</h1>
      {!copied && <p className="warn-text" role="alert">瀏覽器不允許自動複製。請長按或全選下方的提示詞，再複製。</p>}
      <div className="handoff">
        <ol className="steps">
          <li>
            <h2>打開你常用的 AI</h2>
            <div className="ai-links">
              {AI_LINKS.map(([name, url], index) => (
                <a key={name} href={url} target="_blank" rel="noreferrer" className={`button ${index ? "secondary" : "primary"}`}>
                  打開 {name}
                </a>
              ))}
            </div>
            <p className="hint">能不能生成圖片、一天幾次，要看你的帳號方案。Claude 只能給文字建議，不能生成照片。</p>
          </li>
          <li>
            <h2>貼上提示詞，附上全身照</h2>
            <p>一個人、從頭到腳都入鏡，光線均勻。可以遮住臉，但示意圖也會遮著。</p>
          </li>
          <li>
            <h2>選一套，看穿上後的樣子</h2>
            <p>AI 給完三套搭配後，告訴它你想看哪一套。</p>
          </li>
        </ol>
        <div>
          <details className="prompt-text" open={!copied}>
            <summary>看提示詞內容</summary>
            <textarea readOnly rows={14} aria-label="提示詞內容" value={prompt} onFocus={(event) => event.target.select()} />
          </details>
          <button type="button" className="button secondary" onClick={copyAgain}>再複製一次</button>
          <p role="status" className="hint">{notice}</p>
          <p className="hint">
            照片會直接交給你選的 AI，依它的隱私政策處理，本站不會收到。示意圖只能看風格和配色，不代表實際合身度，臉也可能有點走樣。
          </p>
        </div>
      </div>
    </>
  );
}
