import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "衣見自己 StyleMe AI",
  description: "選好場合與偏好，產生穿搭提示詞，用你常用的 AI 得到三套搭配。",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f7f7f4", viewportFit: "cover" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hant-TW">
      {process.env.STATIC_CSP && <head><meta httpEquiv="Content-Security-Policy" content={process.env.STATIC_CSP} /></head>}
      <body>
        <header className="site-header">
          <Link href="/" className="wordmark">衣見自己</Link>
          <Link href="/privacy" target="_blank">隱私說明</Link>
        </header>
        {children}
        <footer className="site-footer">穿搭靈感參考，不是身形診斷或購物平台。</footer>
      </body>
    </html>
  );
}
