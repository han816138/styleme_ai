// 只供 E2E 使用的假 AI 伺服器；網站本身不會啟動或退回到它。
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const report = JSON.parse(readFileSync("examples/analysis-response.json", "utf8")).reportData;
report.summary = "以舒適的針織與直筒褲為基礎，做出三種不同輪廓。";
report.photoQuality = { status: "usable", issues: [], retakeTips: [] };
report.shoppingList[0].priceRangeNtd = { min: 500, max: 900 };
const needsPhoto = {
  status: "needs_better_photo",
  photoQuality: { status: "insufficient", issues: ["下半身沒有入鏡。"], retakeTips: ["把手機放遠一點，讓鞋子也入鏡。"] },
};

let scenario = "ok";
let calls = 0;

createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const json = (status, value) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));
  if (req.url === "/control") {
    if (req.method === "POST") { scenario = JSON.parse(body).scenario; calls = 0; }
    return json(200, { scenario, calls });
  }
  calls++;
  if (scenario === "down") return json(500, {});
  if (scenario === "slow") await new Promise((resolve) => setTimeout(resolve, 2500));
  const reportData = scenario === "needs-photo" ? needsPhoto : report;
  json(200, { status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({ reportData }) }] }] });
}).listen(3199, "127.0.0.1");
