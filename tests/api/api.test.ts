import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parse } from "yaml";
import { POST } from "@/app/api/analyze/route";
import { GET as getDemo } from "@/app/api/demo/route";
import { GET as getStatusRoute } from "@/app/api/status/route";
import errorSchema from "@/contracts/error-response.schema.json";
import { isAnalysisResponse } from "@/lib/server/validation";
import { DEFAULT_PREFERENCES } from "@/lib/shared/labels";
import { completeReport, needsPhoto } from "../fixtures";

const ajv = new Ajv2020({ strict: false });
addFormats(ajv);
const isError = ajv.compile(errorSchema);
const openapi = parse(readFileSync("contracts/openapi.yaml", "utf8"));
const isStatus = ajv.compile(openapi.paths["/api/status"].get.responses["200"].content["application/json"].schema);

const API_KEY = "test-key-never-exposed";
const provider = vi.fn<typeof fetch>();
const logs = vi.spyOn(console, "info").mockImplementation(() => {});

const modelReply = (reportData: unknown) =>
  Response.json({
    status: "completed",
    output: [
      { type: "reasoning" },
      { type: "message", content: [{ type: "output_text", text: JSON.stringify({ reportData }) }] },
    ],
  });

const solid = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#8899aa" } });
const jpeg = (width = 600, height = 900) => solid(width, height).jpeg().toBuffer();

type Field = [string, string | Blob];
const photoField = (bytes: Buffer, type = "image/jpeg"): Field => ["photo", new Blob([new Uint8Array(bytes)], { type })];
const fields = (photo: Field, patch: Record<string, string> = {}): Field[] => [
  photo,
  ...Object.entries({ preferences: JSON.stringify(DEFAULT_PREFERENCES), consent: "true", consentPolicyVersion: "v1.0", ...patch }),
];

function post(body: Field[] | BodyInit, headers: Record<string, string> = {}) {
  let payload: BodyInit;
  if (Array.isArray(body)) {
    const form = new FormData();
    for (const [name, value] of body) form.append(name, value);
    payload = form;
  } else payload = body;
  return POST(new Request("http://localhost:3000/api/analyze", {
    method: "POST", body: payload, headers: { origin: "http://localhost:3000", ...headers }, duplex: "half",
  } as RequestInit));
}

async function expectError(response: Response, status: number, code: string) {
  const text = await response.text();
  const body = JSON.parse(text);
  expect([response.status, body.error?.code]).toEqual([status, code]);
  expect(isError(body)).toBe(true);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(text).not.toContain(API_KEY);
}

beforeEach(() => {
  provider.mockReset().mockImplementation(async () => modelReply(completeReport()));
  logs.mockClear();
  vi.stubGlobal("fetch", provider);
  vi.stubEnv("APP_MODE", "live");
  vi.stubEnv("OPENAI_API_KEY", API_KEY);
  vi.stubEnv("OPENAI_MODEL", "test-model");
  vi.stubEnv("AI_PROVIDER_DISPLAY_NAME", "Test AI");
  vi.stubEnv("AI_PROVIDER_PRIVACY_URL", "https://example.com/privacy");
  vi.stubEnv("ANALYSIS_RATE_LIMIT", "1000");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("模式（AT-01、14、26）", () => {
  it.each([["demo", {}], ["live", {}], ["unavailable", { OPENAI_API_KEY: "" }]])("status 為 %s 時符合 OpenAPI", async (mode, env) => {
    if (mode === "demo") vi.stubEnv("APP_MODE", "demo");
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value as string);
    const response = getStatusRoute();
    const text = await response.text();
    expect(JSON.parse(text).mode).toBe(mode);
    expect(isStatus(JSON.parse(text))).toBe(true);
    expect(text).not.toMatch(/test-key|test-model/);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("demo 報告固定且不呼叫 AI", async () => {
    const body = await getDemo().json();
    expect(isAnalysisResponse(body)).toBe(true);
    expect(body.mode).toBe("demo");
    expect(provider).not.toHaveBeenCalled();
  });

  it("demo 模式與未設定時拒絕分析", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    await expectError(await post(fields(photoField(await jpeg()))), 503, "PROVIDER_NOT_CONFIGURED");
    vi.stubEnv("APP_MODE", "demo");
    await expectError(await post(fields(photoField(await jpeg()))), 503, "MODE_UNAVAILABLE");
    expect(provider).not.toHaveBeenCalled();
  });
});

describe("成功（AT-06、07、17）", () => {
  it.each(["jpeg", "png", "webp"] as const)("接受 %s 並回傳 live 報告", async (format) => {
    const bytes = await solid(600, 900).toFormat(format).toBuffer();
    const response = await post(fields(photoField(bytes, `image/${format}`)));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(isAnalysisResponse(body)).toBe(true);
    expect(body.mode).toBe("live");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("照片不足時只回傳補拍指引", async () => {
    provider.mockResolvedValue(modelReply(needsPhoto));
    expect((await (await post(fields(photoField(await jpeg())))).json()).reportData).toEqual(needsPhoto);
  });

  it("送往 AI 的圖片已轉正、縮小、去除 EXIF／GPS；請求不留存", async () => {
    const source = await solid(2400, 1200)
      .withExif({ IFD0: { Make: "SecretCam", Orientation: "6" }, IFD3: { GPSLatitude: "25/1 2/1 0/1" } })
      .withMetadata({ orientation: 6 })
      .jpeg().toBuffer();
    expect((await sharp(source).metadata()).exif).toBeDefined();
    const response = await post(fields(photoField(source)));
    expect(response.status).toBe(200);

    const [url, init] = provider.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    const sent = JSON.parse(String(init?.body));
    expect(sent).toMatchObject({ store: false, model: "test-model", text: { format: { type: "json_schema", strict: true } } });
    const [text, image] = sent.input[0].content;
    expect(text.text).toContain('"occasion":"no_preference"');
    const outbound = Buffer.from(image.image_url.split(",")[1], "base64");
    const meta = await sharp(outbound).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", 800, 1600]);
    expect([meta.exif, meta.xmp, meta.iptc]).toEqual([undefined, undefined, undefined]);

    // 日誌只有代碼與耗時
    const logged = JSON.stringify(logs.mock.calls);
    expect(logs).toHaveBeenCalledTimes(1);
    expect(logged).not.toMatch(/base64|no_preference|test-key|針織/);
    expect(await response.text()).not.toContain("base64");
  });
});

describe("拒絕不合規請求，且不呼叫 AI（AT-05、16、18）", () => {
  afterEach(() => expect(provider).not.toHaveBeenCalled());

  it("同意缺失或版本不符", async () => {
    const photo = photoField(await jpeg());
    await expectError(await post(fields(photo).filter(([name]) => name !== "consent")), 400, "CONSENT_REQUIRED");
    await expectError(await post(fields(photo, { consent: "false" })), 400, "CONSENT_REQUIRED");
    await expectError(await post(fields(photo, { consentPolicyVersion: "v0.9" })), 400, "CONSENT_REQUIRED");
  });

  it("額外、重複欄位與非法偏好", async () => {
    const photo = photoField(await jpeg());
    await expectError(await post([...fields(photo), ["url", "http://x"]]), 400, "INVALID_REQUEST");
    await expectError(await post([...fields(photo), photo]), 400, "INVALID_REQUEST");
    await expectError(await post(fields(photo, { preferences: "{bad" })), 400, "INVALID_REQUEST");
    await expectError(await post(fields(photo, { preferences: "{}" })), 400, "INVALID_REQUEST");
    await expectError(await post(fields(["photo", "https://example.com/a.jpg"])), 400, "INVALID_REQUEST");
  });

  it("跨站來源、缺少來源、錯誤 Content-Type", async () => {
    const body = fields(photoField(await jpeg()));
    await expectError(await post(body, { origin: "https://evil.example" }), 400, "INVALID_REQUEST");
    await expectError(await post(body, { origin: "null" }), 400, "INVALID_REQUEST");
    await expectError(await post("{}", { "content-type": "application/json" }), 400, "INVALID_REQUEST");
  });

  it("照片超過 4 MiB", async () => {
    await expectError(await post(fields(photoField(Buffer.alloc(4 * 1024 * 1024 + 1)))), 413, "PAYLOAD_TOO_LARGE");
  });

  it("沒有 Content-Length 的超大 body 讀到上限就中止", async () => {
    let sent = 0;
    const endless = new ReadableStream({ pull(c) { sent += 65536; c.enqueue(new Uint8Array(65536)); } });
    await expectError(await post(endless, { "content-type": "multipart/form-data; boundary=x" }), 413, "PAYLOAD_TOO_LARGE");
    expect(sent).toBeLessThan(6 * 1024 * 1024);
  });

  it("畫素過大、太小", async () => {
    const huge = await solid(5000, 4001).png({ compressionLevel: 9 }).toBuffer();
    await expectError(await post(fields(photoField(huge, "image/png"))), 413, "PAYLOAD_TOO_LARGE");
    await expectError(await post(fields(photoField(await jpeg(127, 400)))), 400, "INVALID_IMAGE");
  });

  it("動畫 WebP 與動畫 PNG", async () => {
    const frames = Buffer.alloc(200 * 400 * 3, 90).fill(200, 200 * 200 * 3);
    const webp = await sharp(frames, { raw: { width: 200, height: 400, channels: 3, pageHeight: 200 } }).webp().toBuffer();
    expect((await sharp(webp).metadata()).pages).toBe(2);
    await expectError(await post(fields(photoField(webp, "image/webp"))), 415, "UNSUPPORTED_IMAGE");

    const png = await solid(200, 200).png().toBuffer();
    const at = png.indexOf("IDAT") - 4;
    const acTL = Buffer.concat([Buffer.from([0, 0, 0, 8]), Buffer.from("acTL"), Buffer.alloc(12)]);
    const apng = Buffer.concat([png.subarray(0, at), acTL, png.subarray(at)]);
    await expectError(await post(fields(photoField(apng, "image/png"))), 415, "UNSUPPORTED_IMAGE");
  });

  it("截斷、偽裝與格式不符", async () => {
    const noise = await sharp({ create: { width: 400, height: 400, channels: 3, background: "#888", noise: { type: "gaussian", mean: 128, sigma: 40 } } }).png().toBuffer();
    await expectError(await post(fields(photoField(noise.subarray(0, noise.length / 2), "image/png"))), 400, "INVALID_IMAGE");
    await expectError(await post(fields(photoField(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>")))), 415, "UNSUPPORTED_IMAGE");
    await expectError(await post(fields(photoField(await jpeg(), "image/png"))), 415, "UNSUPPORTED_IMAGE");
  });
});

describe("AI 端失敗（AT-08、15、21）", () => {
  const send = async () => post(fields(photoField(await jpeg())));

  it("逾時回 504", async () => {
    vi.stubEnv("AI_TIMEOUT_MS", "20");
    provider.mockImplementation((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    }));
    await expectError(await send(), 504, "PROVIDER_TIMEOUT");
  });

  it("連線失敗與上游錯誤回 502，不外洩上游內容，也不自動重試", async () => {
    provider.mockRejectedValue(new Error(`boom ${API_KEY}`));
    await expectError(await send(), 502, "PROVIDER_ERROR");
    provider.mockReset().mockResolvedValue(new Response(`upstream ${API_KEY}`, { status: 401 }));
    await expectError(await send(), 502, "PROVIDER_ERROR");
    expect(provider).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logs.mock.calls)).not.toContain(API_KEY);
  });

  it.each<[string, () => Response]>([
    ["不是 JSON", () => new Response("oops")],
    ["拒答", () => Response.json({ status: "completed", output: [{ type: "message", content: [{ type: "refusal", refusal: "no" }] }] })],
    ["輸出被截斷", () => Response.json({ status: "incomplete", output: [] })],
    ["不合契約", () => modelReply({ status: "complete" })],
    ["語意違規", () => modelReply(completeReport((r) => { r.styleFramework.confidence = "medium"; }))],
    ["回應過大", () => new Response("x".repeat(1024 * 1024 + 1))],
  ])("%s 回 502", async (_name, reply) => {
    provider.mockImplementation(async () => reply());
    await expectError(await send(), 502, "INVALID_MODEL_OUTPUT");
  });
});

describe("限流（AT-19）", () => {
  it("同時兩件回 429；失敗後會釋放名額", async () => {
    let finish = () => {};
    provider.mockImplementationOnce(() => new Promise((resolve) => { finish = () => resolve(modelReply(completeReport())); }));
    const body = fields(photoField(await jpeg()));
    const first = post(body);
    await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(1));
    const second = await post(body);
    expect(Number(second.headers.get("retry-after"))).toBeGreaterThan(0);
    await expectError(second, 429, "RATE_LIMITED");
    finish();
    expect((await first).status).toBe(200);

    provider.mockRejectedValueOnce(new Error("down"));
    expect((await post(body)).status).toBe(502);
    expect((await post(body)).status).toBe(200);
  });

  it("超過次數上限回 429", async () => {
    vi.stubEnv("ANALYSIS_RATE_LIMIT", "1"); // 前面的測試已用掉額度
    const response = await post(fields(photoField(await jpeg())));
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    await expectError(response, 429, "RATE_LIMITED");
    expect(provider).not.toHaveBeenCalled();
  });
});
