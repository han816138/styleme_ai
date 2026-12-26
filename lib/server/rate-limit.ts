import "server-only";
import { ApiError } from "./errors";

const MAX_CONCURRENT_PER_CLIENT = 1;
const MAX_CONCURRENT_TOTAL = 3;

/** shortcut: 額度只存在單一行程的記憶體，公開或多 instance 部署前改用共享儲存。 */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  private active = new Map<string, number>();
  private total = 0;

  /** 佔用一個併發名額。真正要呼叫 AI 前再 commit()，格式錯誤的請求不會扣次數。 */
  enter(client: string, limit: number, windowMs: number): { commit: () => void; release: () => void } {
    const now = Date.now();
    const recent = (this.hits.get(client) ?? []).filter((t) => t > now - windowMs);
    if (recent.length) this.hits.set(client, recent);
    else this.hits.delete(client);

    if (recent.length >= limit) {
      throw new ApiError("RATE_LIMITED", Math.ceil((recent[0] + windowMs - now) / 1000));
    }
    const running = this.active.get(client) ?? 0;
    if (running >= MAX_CONCURRENT_PER_CLIENT || this.total >= MAX_CONCURRENT_TOTAL) {
      throw new ApiError("RATE_LIMITED", 5);
    }
    this.active.set(client, running + 1);
    this.total++;

    return {
      commit: () => this.hits.set(client, [...recent, Date.now()]),
      release: () => {
        this.active.delete(client);
        this.total--;
      },
    };
  }
}

export const analysisLimiter = new RateLimiter();
