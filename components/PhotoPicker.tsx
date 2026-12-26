"use client";

import { useState } from "react";
import { ACCEPTED_TYPES, normalizeImage, PhotoError, type ClientPhoto } from "@/lib/client/image-normalize";

export function PhotoPicker({ photo, onChange }: { photo: ClientPhoto | null; onChange: (photo: ClientPhoto | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    onChange(null);
    try {
      onChange(await normalizeImage(file));
    } catch (e) {
      setError(e instanceof PhotoError ? e.message : "這張照片無法處理，請換一張。");
    } finally {
      setBusy(false);
    }
  }

  const input = (label: string, className: string, camera: boolean) => (
    <label className={`button ${className}`} data-disabled={busy}>
      {label}
      <input
        type="file"
        className="visually-hidden"
        accept={ACCEPTED_TYPES.join(",")}
        capture={camera ? "environment" : undefined}
        disabled={busy}
        aria-describedby="photo-hint photo-error"
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = ""; // 讓同一個檔案可以再選一次
        }}
      />
    </label>
  );

  return (
    <section
      className="photo"
      aria-labelledby="photo-title"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        void pick(event.dataTransfer.files[0]);
      }}
    >
      <h2 id="photo-title">全身照片</h2>
      <div className="photo-frame" aria-busy={busy}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob 預覽不能經過圖片最佳化伺服器
          <img src={photo.url} width={photo.width} height={photo.height} alt="你選擇的照片預覽" />
        ) : (
          <p role="status">{busy ? "正在這台裝置上處理照片…" : "一個人、從頭到腳都入鏡。請別人幫忙拍，或把手機立好用計時器自拍；遮住臉也可以。"}</p>
        )}
      </div>
      <div className="photo-actions">
        {input(photo ? "重新選擇" : "從相簿選擇", "secondary", false)}
        {/* 選好照片後，畫面上的主要按鈕只留「開始 AI 分析」 */}
        {input(photo ? "重新拍照" : "拍照", `${photo ? "secondary" : "primary"} camera-only`, true)}
        {photo && (
          <button type="button" className="button quiet" onClick={() => onChange(null)}>移除</button>
        )}
      </div>
      <p id="photo-error" className="error-text" role="alert">{error}</p>
      {photo?.lowResolution && <p className="warn-text">這張照片偏小，仍可分析，但細節可能看不清楚。</p>}
      <p id="photo-hint" className="hint">JPG、PNG 或 WebP，10 MB 以內。選好後只在這台裝置上處理，按下「開始 AI 分析」才會送出。</p>
    </section>
  );
}
