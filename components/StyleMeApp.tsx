"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import demoReport from "@/examples/analysis-response.json";
import { copyText } from "@/lib/client/copy";
import type { ClientPhoto } from "@/lib/client/image-normalize";
import type { AnalysisResponse, ErrorResponse, NeedsPhotoReport, StatusResponse } from "@/lib/shared/contracts";
import { countChars, DEFAULT_PREFERENCES, MAX_NOTES } from "@/lib/shared/labels";
import { buildPrompt } from "@/lib/shared/prompt";
import { PhotoPicker } from "./PhotoPicker";
import { PreferencesForm } from "./PreferencesForm";
import { PromptHandoff } from "./PromptHandoff";
import { ReportView } from "./ReportView";

type View =
  | { name: "landing" }
  | { name: "editing" }
  | { name: "handoff"; prompt: string; copied: boolean }
  | { name: "analyzing" }
  | { name: "result"; response: AnalysisResponse }
  | { name: "error"; message: string; retry: (() => void) | null };

// 伺服器最多等 AI 60 秒；多留一點時間給上傳，避免斷線時無限等待。
const CLIENT_TIMEOUT_MS = 80_000;
const NETWORK_MESSAGE = "連不上伺服器，這次沒有產生報告。請確認網路後再試一次。";

export function StyleMeApp({ status, hero }: { status: StatusResponse; hero: ReactNode }) {
  const [view, setView] = useState<View>({ name: "landing" });
  const [photo, setPhoto] = useState<ClientPhoto | null>(null);
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [consent, setConsent] = useState(false);
  const run = useRef<AbortController | null>(null);
  const main = useRef<HTMLElement>(null);
  const resetDialog = useRef<HTMLDialogElement>(null);
  // 沒有設定金鑰時走提示詞流程：使用者帶著提示詞與照片去自己的 AI，本站不接觸照片。
  const live = status.mode === "live";

  // 換畫面時把焦點與捲動位置帶到新標題，鍵盤與螢幕閱讀器才跟得上。
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
    main.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }, [view.name]);

  function changePhoto(next: ClientPhoto | null) {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(next);
    setConsent(false);
  }

  function stop(next: View) {
    run.current?.abort();
    run.current = null;
    setView(next);
  }

  function reset() {
    changePhoto(null);
    setPreferences(DEFAULT_PREFERENCES);
    stop({ name: "landing" });
  }

  /** 每次請求有自己的 controller；晚到的舊回應發現自己已被取代就不更新畫面。 */
  async function request(url: string, init: RequestInit, retry: () => void) {
    run.current?.abort();
    const controller = new AbortController();
    run.current = controller;
    const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
    let next: View;
    try {
      const response = await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
      const body: unknown = await response.json();
      if (response.ok) {
        next = { name: "result", response: body as AnalysisResponse };
      } else {
        const { message, retryable } = (body as ErrorResponse).error;
        next = { name: "error", message, retry: retryable ? retry : null };
      }
    } catch {
      next = { name: "error", message: NETWORK_MESSAGE, retry };
    } finally {
      clearTimeout(timer);
    }
    if (run.current !== controller) return;
    run.current = null;
    setView(next);
  }

  function showDemo() {
    stop({ name: "result", response: demoReport as AnalysisResponse });
  }

  async function makePrompt() {
    const prompt = buildPrompt(preferences);
    setView({ name: "handoff", prompt, copied: await copyText(prompt) });
  }

  function analyze() {
    if (!photo || !consent || !live) return;
    const form = new FormData();
    form.set("photo", photo.blob, "photo.jpg");
    form.set("preferences", JSON.stringify(preferences));
    form.set("consent", "true");
    form.set("consentPolicyVersion", status.consentPolicyVersion);
    setView({ name: "analyzing" });
    void request("/api/analyze", { method: "POST", body: form }, analyze);
  }

  const edit = () => setView({ name: "editing" });
  const demoButton = (style: string) => (
    <button type="button" className={`button ${style}`} onClick={showDemo}>看示範報告</button>
  );
  const clearButton = (
    <button
      type="button"
      className="button quiet"
      onClick={() => {
        const dialog = resetDialog.current;
        if (view.name !== "result" || !dialog) return reset();
        dialog.returnValue = ""; // 避免按 Esc 時沿用上一次的「清除」
        dialog.showModal();
      }}
    >
      清除本次資料
    </button>
  );

  function renderLanding() {
    return (
      <>
        <section className="hero">
          <div className="hero-art">{hero}</div>
          <div className="hero-text">
            <h1 tabIndex={-1}>找到適合你的穿搭方向</h1>
            <p>
              {live
                ? "上傳全身照與簡單偏好，取得可實際穿出門的三套搭配建議。"
                : "選好偏好，拿著提示詞和全身照去問你常用的 AI，得到三套搭配，還能看穿上後的示意圖。"}
            </p>
            <div className="hero-actions">
              <button type="button" className="button primary" onClick={edit}>{live ? "開始穿搭分析" : "製作我的提示詞"}</button>
              {demoButton("secondary")}
            </div>
            <p className="mode-note">
              {live
                ? `真實 AI 分析已啟用，照片會由 ${status.providerName} 處理。`
                : "不用註冊。照片由你直接交給自己選的 AI，不會經過本站。"}
              {status.mode === "unavailable" && "站內 AI 分析尚未設定完成，請先用提示詞。"}
            </p>
          </div>
        </section>
        <section className="guide" aria-labelledby="guide-title">
          <h2 id="guide-title">怎麼拍比較好分析</h2>
          <ul>
            <li>畫面裡只有你一個人，從頭到腳都入鏡。</li>
            <li>穿平常的衣服就好，不用緊身，也不用擺姿勢。</li>
            <li>站在光線均勻的地方，別讓包包或家具擋住衣服。</li>
            <li>可以遮住臉，坐著或使用輔具也可以。</li>
          </ul>
          <p>拍得不完整也能試，看不清楚時{live ? "我們" : " AI "}會告訴你怎麼補拍。<Link href="/privacy">了解照片如何使用</Link></p>
        </section>
      </>
    );
  }

  const notesTooLong = countChars(preferences.notes) > MAX_NOTES;

  function renderPromptEditor() {
    const blocked = notesTooLong ? "其他需求超過 200 字" : !consent ? "請先確認照片使用條件" : null;
    return (
      <>
        <h1 tabIndex={-1}>製作我的提示詞</h1>
        <div className="editor prompt-editor">
          <PreferencesForm value={preferences} onChange={setPreferences} />
          <section className="consent" aria-labelledby="consent-title">
            <h2 id="consent-title">提示詞會請 AI 做兩件事</h2>
            <ol>
              <li>看你的照片，給三套搭配、配色和購物搜尋詞。</li>
              <li>把你選的那一套換到照片上，生成穿上後的示意圖。</li>
            </ol>
            <label className="consent-check">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              <span>我要用的照片，照片中的人已成年，而且是我本人，或已同意我這樣使用。</span>
            </label>
            <p className="hint">照片在下一步直接交給你選的 AI，不用傳到這裡。<Link href="/privacy" target="_blank">完整隱私說明</Link></p>
          </section>
        </div>
        <div className="end-actions">{demoButton("secondary")}{clearButton}</div>
        <div className="action-bar">
          <p id="blocked-reason" aria-live="polite">{blocked ?? "準備好了"}</p>
          <div>
            <button type="button" className="button primary" disabled={blocked !== null} aria-describedby="blocked-reason" onClick={makePrompt}>
              複製提示詞
            </button>
          </div>
        </div>
      </>
    );
  }

  function renderPhotoEditor() {
    const blocked = !photo ? "請先選擇照片"
      : notesTooLong ? "其他需求超過 200 字"
      : !consent ? "請先勾選同意"
      : null;
    return (
      <>
        <h1 tabIndex={-1}>照片與偏好</h1>
        <div className="editor">
          <PhotoPicker photo={photo} onChange={changePhoto} />
          <div>
            <PreferencesForm value={preferences} onChange={setPreferences} />
            <section className="consent" aria-labelledby="consent-title">
              <h2 id="consent-title">照片怎麼處理</h2>
              <p>
                只在這次分析使用。送出後由 {status.providerName} 處理，該服務自身的資料保留政策可能不同（
                <a href={status.providerPrivacyUrl ?? undefined} target="_blank" rel="noreferrer">{status.providerName} 隱私政策</a>
                ）。請確認圖片是你本人，或已取得照片中人物同意。
              </p>
              <label className="consent-check">
                <input type="checkbox" checked={consent} disabled={!photo} onChange={(event) => setConsent(event.target.checked)} />
                <span>我已了解並同意本次照片及偏好送往 AI 服務以產生穿搭建議。</span>
              </label>
              <p className="hint">
                {!photo && "選好照片後才能勾選。"}
                <Link href="/privacy" target="_blank">完整隱私說明</Link>（版本 {status.consentPolicyVersion}）
              </p>
            </section>
            <div className="end-actions">{clearButton}</div>
          </div>
        </div>
        <div className="action-bar">
          <p id="blocked-reason" aria-live="polite">{blocked ?? "準備好了"}</p>
          <div>
            <button type="button" className="button primary" disabled={blocked !== null} aria-describedby="blocked-reason" onClick={analyze}>
              開始 AI 分析
            </button>
          </div>
        </div>
      </>
    );
  }

  function renderNeedsPhoto(report: NeedsPhotoReport) {
    return (
      <section className="message">
        <h1 tabIndex={-1}>需要換一張照片</h1>
        <p>這張照片不足以提供可靠的全身搭配參考。</p>
        <h2>原因</h2>
        <ul>{report.photoQuality.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
        <h2>你可以試著</h2>
        <ul>{report.photoQuality.retakeTips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
        <div className="end-actions">
          <button type="button" className="button primary" onClick={() => { changePhoto(null); edit(); }}>換一張照片</button>
          {clearButton}
        </div>
      </section>
    );
  }

  function renderResult({ mode, reportData }: AnalysisResponse) {
    if (reportData.status === "needs_better_photo") return renderNeedsPhoto(reportData);
    const isDemo = mode === "demo";
    return (
      <>
        <h1 tabIndex={-1}>{isDemo ? "示範穿搭報告" : "你的穿搭建議"}</h1>
        <ReportView mode={mode} report={reportData} photoUrl={isDemo ? undefined : photo?.url} />
        <div className="end-actions">
          {isDemo ? (
            <button type="button" className="button secondary" onClick={edit}>{live ? "用自己的照片分析" : "製作我的提示詞"}</button>
          ) : (
            <>
              <button type="button" className="button secondary" onClick={edit}>修改偏好再分析</button>
              <button type="button" className="button secondary" onClick={analyze}>用相同條件重新分析</button>
              {demoButton("quiet")}
            </>
          )}
          {clearButton}
        </div>
      </>
    );
  }

  function renderView() {
    switch (view.name) {
      case "landing":
        return renderLanding();
      case "editing":
        return live ? renderPhotoEditor() : renderPromptEditor();
      case "handoff":
        return (
          <>
            <PromptHandoff prompt={view.prompt} initiallyCopied={view.copied} />
            <div className="end-actions">
              <button type="button" className="button secondary" onClick={edit}>修改偏好</button>
              {clearButton}
            </div>
          </>
        );
      case "analyzing":
        return (
          <section className="message">
            <h1 tabIndex={-1}>正在整理你的穿搭建議</h1>
            <div className="spinner" aria-hidden="true" />
            <p role="status">依照片品質與偏好產生搭配；可能需要數十秒。</p>
            <button type="button" className="button secondary" onClick={() => stop({ name: "editing" })}>取消等待</button>
            <p className="hint">照片可能已經送達 AI 服務；取消只會停止等待，不保證對方停止處理。</p>
          </section>
        );
      case "result":
        return renderResult(view.response);
      case "error":
        return (
          <section className="message" role="alert">
            <h1 tabIndex={-1}>這次沒有完成</h1>
            <p>{view.message}</p>
            {photo && <p className="hint">照片與偏好還在，不用重新填寫。</p>}
            <div className="end-actions">
              {view.retry && <button type="button" className="button primary" onClick={view.retry}>再試一次</button>}
              <button type="button" className="button secondary" onClick={edit}>{live ? "回到照片與偏好" : "回到偏好"}</button>
              {demoButton("quiet")}
            </div>
          </section>
        );
    }
  }

  return (
    <main
      ref={main}
      className={`view-${view.name}`}
      // Safari 點按鈕時不會給它焦點，對話框關閉後就回不到原處。
      onClickCapture={(event) => (event.target as Element).closest("button")?.focus()}
    >
      {renderView()}
      <dialog
        ref={resetDialog}
        aria-labelledby="reset-title"
        onClose={(event) => { if (event.currentTarget.returnValue === "clear") reset(); }}
      >
        <h2 id="reset-title">清除照片、偏好與報告？</h2>
        <p>清除後無法復原。已下載的檔案，以及 AI 服務已收到的資料不會一起刪除。</p>
        <form method="dialog" className="dialog-actions">
          <button className="button secondary">取消</button>
          <button className="button danger" value="clear">清除</button>
        </form>
      </dialog>
    </main>
  );
}
