import "server-only";
import type { Preferences } from "@/lib/shared/contracts";
import type { LiveConfig } from "./config";
import { openaiProvider } from "./openai-adapter";

export interface AnalysisInput {
  jpeg: Buffer;
  preferences: Preferences;
  signal: AbortSignal;
}

/** 回傳模型產生、尚未驗證的 reportData。更換 AI 服務時只需替換這個函式的實作。 */
export type AnalysisProvider = (config: LiveConfig, input: AnalysisInput) => Promise<unknown>;

export const analyzeWithProvider: AnalysisProvider = openaiProvider;
