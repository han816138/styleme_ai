import "server-only";
import { connection } from "next/server";
import { CONSENT_POLICY_VERSION, type StatusResponse } from "@/lib/shared/contracts";

export interface LiveConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
  timeoutMs: number;
  providerName: string;
  providerPrivacyUrl: string;
}

export type AppConfig = { mode: "demo" } | { mode: "unavailable" } | { mode: "live"; live: LiveConfig };

const MAX_TIMEOUT_MS = 60_000;

export function positiveInt(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function isHttps(value: string): boolean {
  return URL.canParse(value) && new URL(value).protocol === "https:";
}

// OPENAI_BASE_URL 只給自動化測試接本機假伺服器；其他非 https 位址一律視為設定錯誤。
function isAllowedBaseUrl(value: string): boolean {
  return isHttps(value) || (URL.canParse(value) && new URL(value).hostname === "127.0.0.1");
}

export function getConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  if (env.STATIC_EXPORT === "1" || env.APP_MODE?.trim() !== "live") return { mode: "demo" };

  const apiKey = env.OPENAI_API_KEY?.trim();
  const model = env.OPENAI_MODEL?.trim();
  const providerName = env.AI_PROVIDER_DISPLAY_NAME?.trim();
  const providerPrivacyUrl = env.AI_PROVIDER_PRIVACY_URL?.trim();
  const baseUrl = env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1";
  if (
    (env.AI_PROVIDER?.trim() || "openai") !== "openai" ||
    !apiKey || !model || !providerName ||
    !providerPrivacyUrl || !isHttps(providerPrivacyUrl) ||
    !isAllowedBaseUrl(baseUrl)
  ) {
    return { mode: "unavailable" };
  }
  const timeoutMs = Math.min(positiveInt(env.AI_TIMEOUT_MS, MAX_TIMEOUT_MS), MAX_TIMEOUT_MS);
  return { mode: "live", live: { apiKey, model, baseUrl, timeoutMs, providerName, providerPrivacyUrl } };
}

export function getStatus(): StatusResponse {
  const config = getConfig();
  const live = config.mode === "live" ? config.live : null;
  return {
    mode: config.mode,
    configured: live !== null,
    providerName: live?.providerName ?? null,
    providerPrivacyUrl: live?.providerPrivacyUrl ?? null,
    consentPolicyVersion: CONSENT_POLICY_VERSION,
  };
}

/** 頁面用：伺服器版每次請求都重讀設定；靜態版在建置時就固定。 */
export async function getPageStatus(): Promise<StatusResponse> {
  if (process.env.STATIC_EXPORT !== "1") await connection();
  return getStatus();
}
