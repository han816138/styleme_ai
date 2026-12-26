"use client";

import { useRef, useState } from "react";
import type { AnalysisResponse, CompleteReport } from "@/lib/shared/contracts";
import {
  CATEGORY_LABELS, COLOR_USE_LABELS, CONFIDENCE_LABELS, FRAMEWORK_LABELS, priceText, QUALITY_LABELS,
} from "@/lib/shared/labels";
import { DEMO_NOTICE, outfitToText, reportToText } from "@/lib/shared/report-text";
import { colorFor, Garments } from "./Garments";

function List({ items }: { items: string[] }) {
  return <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

export function ReportView({ mode, report, photoUrl }: { mode: AnalysisResponse["mode"]; report: CompleteReport; photoUrl?: string }) {
  const [notice, setNotice] = useState("");
  const [manualText, setManualText] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { photoQuality, styleFramework: framework } = report;

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`已複製${what}`);
    } catch {
      // 手機用區網 http 連線時沒有 Clipboard API，改讓使用者自行選取。
      setManualText(text);
      setNotice("");
      dialog.current?.showModal();
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([reportToText(mode, report)], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "styleme-report.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("已下載文字檔");
  }

  return (
    <div className="report">
      <div className="report-bar">
        <p className={mode === "demo" ? "mode-demo" : "mode-live"}>{mode === "demo" ? DEMO_NOTICE : "AI 參考建議"}</p>
        <nav aria-label="報告段落">
          <a href="#points">重點</a>
          <a href="#palette">配色</a>
          <a href="#outfits">三套搭配</a>
          <a href="#shopping">清單</a>
        </nav>
      </div>

      <section id="points">
        <p className="summary">{report.summary}</p>
        {photoUrl && (
          <details className="photo-recall">
            <summary>看這次分析的照片</summary>
            {/* eslint-disable-next-line @next/next/no-img-element -- blob 預覽 */}
            <img src={photoUrl} alt="這次分析的照片" />
          </details>
        )}
        <div className="split">
          <div>
            <h2>{mode === "demo" ? "示範情境的穿搭" : "照片中看到的穿搭"}</h2>
            <List items={report.observations} />
          </div>
          <div>
            <h2>可以這樣調整</h2>
            <List items={report.adjustments} />
          </div>
        </div>
        <div className="split small">
          <div>
            <h3>剪裁試穿方向：{FRAMEWORK_LABELS[framework.primary]}</h3>
            <p className="hint">
              把握程度：{CONFIDENCE_LABELS[framework.confidence]}
              {(framework.primary === "mixed" || framework.primary === "undetermined") && "，多種剪裁都可以試穿"}
            </p>
            <List items={framework.rationale} />
            <p className="hint">{framework.limitations}</p>
          </div>
          <div>
            <h3>照片狀況：{QUALITY_LABELS[photoQuality.status]}</h3>
            {photoQuality.issues.length > 0 ? <List items={photoQuality.issues} /> : <p className="hint">衣物看得清楚，沒有明顯限制。</p>}
            {photoQuality.retakeTips.length > 0 && <p className="hint">{photoQuality.retakeTips.join(" ")}</p>}
          </div>
        </div>
      </section>

      <section id="palette">
        <h2>推薦配色</h2>
        <p className="hint">衣服之間好搭的顏色，不是個人色彩診斷。</p>
        <ul className="palette">
          {report.palette.map((color) => (
            <li key={color.colorName + color.hex}>
              <span className="fabric" style={{ backgroundColor: color.hex }} />
              <div>
                <strong>{color.colorName}</strong>
                <span className="hint">{COLOR_USE_LABELS[color.use]}，{color.hex.toUpperCase()}</span>
                <p>{color.rationale}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="outfits">
        <h2>三套搭配</h2>
        <p className="hint">先從衣櫃找相近的單品。插圖只示意種類與配色，不是商品或試穿結果。</p>
        {report.outfits.map((outfit) => (
          <article className="outfit" key={outfit.title}>
            <Garments items={outfit.items} palette={report.palette} label={`${outfit.title}配色示意圖`} />
            <div className="outfit-body">
              <h3>{outfit.title}</h3>
              <p className="hint">{outfit.occasion}，{outfit.style}</p>
              <dl>
                {outfit.items.map((item) => {
                  const hex = colorFor(item.color, report.palette);
                  return (
                    <div key={item.category}>
                      <dt>{CATEGORY_LABELS[item.category]}</dt>
                      <dd>
                        <strong>{item.name}</strong>
                        <span className="item-meta">
                          {hex && <i style={{ backgroundColor: hex }} />}
                          {item.color}，{item.cutOrMaterial}
                        </span>
                        <span>{item.wearingTip}</span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <h4>搭配重點</h4>
              <List items={outfit.stylingTips} />
              <p>{outfit.rationale}</p>
              <p><strong>替代方案：</strong>{outfit.alternative}</p>
              <button type="button" className="button secondary" onClick={() => copy(outfitToText(outfit, mode), `「${outfit.title}」`)}>
                複製這套搭配
              </button>
            </div>
          </article>
        ))}
      </section>

      <section id="shopping">
        <h2>衣櫃與購物清單</h2>
        <p className="hint">先對照衣櫃，真的缺再用搜尋詞找。這裡沒有即時商品或庫存資料。</p>
        <ul className="shopping">
          {report.shoppingList.map((item) => (
            <li key={item.name + item.searchTerm}>
              <h3>{item.name}</h3>
              <p>{item.preferredCut}，{item.colorOrMaterial}。{item.purpose}</p>
              <p><strong>先找衣櫃：</strong>{item.closetAlternative}</p>
              <p className="hint">{priceText(item.priceRangeNtd)}</p>
              <div className="search-term">
                <code>{item.searchTerm}</code>
                <button type="button" className="button secondary" aria-label={`複製搜尋詞：${item.searchTerm}`} onClick={() => copy(item.searchTerm, "搜尋詞")}>
                  複製搜尋詞
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="split small">
        <div>
          <h2>下一步</h2>
          <List items={report.nextSteps} />
        </div>
        <div>
          <h2>這份建議的限制</h2>
          <List items={report.limitations} />
        </div>
      </section>

      <div className="action-bar">
        <p aria-live="polite">{notice || "離開頁面後報告會消失，請先保存。"}</p>
        <div>
          <button type="button" className="button secondary" onClick={() => copy(reportToText(mode, report), "整份報告")}>複製報告</button>
          <button type="button" className="button primary" onClick={download}>下載文字</button>
        </div>
      </div>

      <dialog ref={dialog} aria-labelledby="manual-copy-title" onClose={() => setManualText(null)}>
        <h2 id="manual-copy-title">請手動複製</h2>
        <p>瀏覽器不允許自動複製。長按或全選下方文字再複製。</p>
        <textarea readOnly rows={10} aria-label="可複製的文字" value={manualText ?? ""} onFocus={(event) => event.target.select()} />
        <form method="dialog" className="dialog-actions"><button className="button primary">關閉</button></form>
      </dialog>
    </div>
  );
}
