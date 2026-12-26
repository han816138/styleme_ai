// 輸出 GitHub Pages 用的靜態版到 out/。用檔案設定環境變數，Windows 與 Linux 才能共用同一個指令。
process.env.STATIC_EXPORT = "1";
process.argv.splice(2, Infinity, "build");
await import("next/dist/bin/next");
