import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";
const isStatic = process.env.STATIC_EXPORT === "1";

// connect-src 'self'：瀏覽器端無法把照片送到本站以外的地方。
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isStatic ? [] : ["frame-ancestors 'none'"]), // <meta> 不支援這一項
].join("; ");

// 靜態版：API 是 .ts、頁面是 .tsx，只收 .tsx 就不會包含 API。GitHub Pages 不能設標頭，CSP 改放在 <meta>。
const staticConfig: NextConfig = {
  output: "export",
  basePath: "/styleme_ai",
  trailingSlash: true,
  pageExtensions: ["tsx"],
  env: { STATIC_CSP: csp },
};

const serverConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["sharp"],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Permissions-Policy", value: "geolocation=(), microphone=(), payment=()" },
      ],
    },
  ],
};

export default isStatic ? staticConfig : serverConfig;
