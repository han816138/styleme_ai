import { randomUUID } from "node:crypto";
import { CONSENT_POLICY_VERSION, type AnalysisResponse, type Preferences } from "@/lib/shared/contracts";
import { readCapped } from "@/lib/server/body";
import { getConfig, positiveInt, type LiveConfig } from "@/lib/server/config";
import { ApiError, errorResponse, json } from "@/lib/server/errors";
import { normalizePhoto } from "@/lib/server/image";
import { analyzeWithProvider } from "@/lib/server/provider";
import { analysisLimiter } from "@/lib/server/rate-limit";
import { isAnalysisResponse, isPreferences, validateReport } from "@/lib/server/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

const MAX_BODY_BYTES = 5 * 1024 * 1024;
const FIELDS = ["photo", "preferences", "consent", "consentPolicyVersion"];

// shortcut: 沒有可信 proxy 可辨識來源，所有人共用一個額度；公開部署前改用經驗證的來源鍵。
const CLIENT_KEY = "local";

export async function POST(request: Request): Promise<Response> {
  const requestId = randomUUID();
  const startedAt = Date.now();
  let outcome = "OK";
  try {
    return json(await analyze(request));
  } catch (error) {
    const apiError = error instanceof ApiError ? error : new ApiError("INTERNAL_ERROR");
    outcome = apiError.code;
    return errorResponse(apiError, requestId);
  } finally {
    // 只記代碼與耗時；照片、偏好、模型輸出與例外內容都不寫入日誌。
    console.info(JSON.stringify({ route: "analyze", requestId, outcome, ms: Date.now() - startedAt }));
  }
}

async function analyze(request: Request): Promise<AnalysisResponse> {
  const config = getConfig();
  if (config.mode === "demo") throw new ApiError("MODE_UNAVAILABLE");
  if (config.mode === "unavailable") throw new ApiError("PROVIDER_NOT_CONFIGURED");
  if (!isSameOrigin(request)) throw new ApiError("INVALID_REQUEST");

  const slot = analysisLimiter.enter(
    CLIENT_KEY,
    positiveInt(process.env.ANALYSIS_RATE_LIMIT, 3),
    positiveInt(process.env.ANALYSIS_RATE_WINDOW_MS, 600_000),
  );
  try {
    const { photo, preferences } = await parseForm(request);
    const jpeg = await normalizePhoto(photo);
    slot.commit();

    const reportData = validateReport(await callProvider(config.live, jpeg, preferences, request.signal), preferences);
    if (!reportData) throw new ApiError("INVALID_MODEL_OUTPUT");

    const response = { mode: "live", reportId: randomUUID(), createdAt: new Date().toISOString(), reportData };
    if (!isAnalysisResponse(response)) throw new ApiError("INVALID_MODEL_OUTPUT");
    return response;
  } finally {
    slot.release();
  }
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host") ?? new URL(request.url).host;
  return origin !== null && URL.canParse(origin) && new URL(origin).host === host;
}

async function parseForm(request: Request): Promise<{ photo: File; preferences: Preferences }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(contentType)) throw new ApiError("INVALID_REQUEST");
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) throw new ApiError("PAYLOAD_TOO_LARGE");
  const body = await readCapped(request.body, MAX_BODY_BYTES);
  if (!body) throw new ApiError("PAYLOAD_TOO_LARGE");

  let form: FormData;
  try {
    form = await new Response(body, { headers: { "Content-Type": contentType } }).formData();
  } catch {
    throw new ApiError("INVALID_REQUEST");
  }
  const keys = [...form.keys()];
  if (keys.some((key) => !FIELDS.includes(key)) || new Set(keys).size !== keys.length) {
    throw new ApiError("INVALID_REQUEST");
  }
  if (form.get("consent") !== "true" || form.get("consentPolicyVersion") !== CONSENT_POLICY_VERSION) {
    throw new ApiError("CONSENT_REQUIRED");
  }

  const photo = form.get("photo");
  let preferences: unknown;
  try {
    preferences = JSON.parse(String(form.get("preferences")));
  } catch {
    throw new ApiError("INVALID_REQUEST");
  }
  if (!(photo instanceof File) || !isPreferences(preferences)) throw new ApiError("INVALID_REQUEST");
  return { photo, preferences: { ...preferences, notes: preferences.notes.trim() } };
}

async function callProvider(live: LiveConfig, jpeg: Buffer, preferences: Preferences, clientSignal: AbortSignal) {
  const timeout = AbortSignal.timeout(live.timeoutMs);
  try {
    return await analyzeWithProvider(live, { jpeg, preferences, signal: AbortSignal.any([clientSignal, timeout]) });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(timeout.aborted ? "PROVIDER_TIMEOUT" : "PROVIDER_ERROR");
  }
}
