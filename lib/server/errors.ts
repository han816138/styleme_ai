import type { ErrorCode, ErrorResponse } from "@/lib/shared/contracts";

const ERRORS: Record<ErrorCode, { status: number; message: string; retryable: boolean }> = {
  INVALID_REQUEST: { status: 400, message: "送出的資料格式不正確，請重新整理頁面後再試。", retryable: false },
  CONSENT_REQUIRED: { status: 400, message: "請先閱讀並同意本次 AI 處理。", retryable: false },
  INVALID_IMAGE: { status: 400, message: "這張照片無法讀取，請換一張完整、清楚的照片。", retryable: false },
  PAYLOAD_TOO_LARGE: { status: 413, message: "照片檔案或畫素過大，請選擇較小的圖片。", retryable: false },
  UNSUPPORTED_IMAGE: { status: 415, message: "目前支援 JPG、PNG、WebP；請重新選擇照片。", retryable: false },
  RATE_LIMITED: { status: 429, message: "分析次數暫時達上限，請稍後再試。", retryable: true },
  PROVIDER_ERROR: { status: 502, message: "AI 服務暫時無法完成分析，這次未產生報告。請稍後重試。", retryable: true },
  INVALID_MODEL_OUTPUT: { status: 502, message: "AI 回傳未能通過驗證，這次未產生報告。請稍後重試。", retryable: true },
  MODE_UNAVAILABLE: { status: 503, message: "目前是示範模式，沒有啟用真實 AI 分析。你仍可查看示範報告。", retryable: false },
  PROVIDER_NOT_CONFIGURED: { status: 503, message: "真實 AI 分析尚未設定。你仍可查看示範報告。", retryable: false },
  PROVIDER_TIMEOUT: { status: 504, message: "AI 尚未完成本次分析。你可以稍後重試。", retryable: true },
  INTERNAL_ERROR: { status: 500, message: "系統發生問題，這次未產生報告。請稍後重試。", retryable: true },
};

export class ApiError extends Error {
  constructor(readonly code: ErrorCode, readonly retryAfter?: number) {
    super(code);
  }
}

export function json(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  return Response.json(body, { ...init, headers });
}

export function errorResponse(error: ApiError, requestId: string): Response {
  const { status, message, retryable } = ERRORS[error.code];
  const body: ErrorResponse = { error: { code: error.code, message, retryable, requestId } };
  return json(body, {
    status,
    headers: error.retryAfter === undefined ? {} : { "Retry-After": String(error.retryAfter) },
  });
}
