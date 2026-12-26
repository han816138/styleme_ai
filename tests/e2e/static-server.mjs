// 模擬 GitHub Pages：把 out/ 放在 /styleme_ai/ 底下，沒有任何 API。
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

const BASE = "/styleme_ai/";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain; charset=utf-8" };

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  try {
    if (!["GET", "HEAD"].includes(request.method) || !pathname.startsWith(BASE)) throw new Error("not found");
    const file = path.join("out", pathname.slice(BASE.length), pathname.endsWith("/") ? "index.html" : "");
    // Next 在 Windows 匯出時把 __next.a.b.txt 誤存成 __next.a/b.txt；正式版在 Linux 建置，沒有這個問題。
    const body = await readFile(file).catch(() => readFile(file.replace(/(__next\..+)\.(__PAGE__\.txt)$/, "$1/$2")));
    response.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(3103, "127.0.0.1");
