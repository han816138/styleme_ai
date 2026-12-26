import { afterEach, describe, expect, it, vi } from "vitest";
import demo from "@/examples/analysis-response.json";
import { colorFor } from "@/components/Garments";
import { getConfig } from "@/lib/server/config";
import { RateLimiter } from "@/lib/server/rate-limit";
import type { CompleteReport, PaletteColor } from "@/lib/shared/contracts";
import { countChars, priceText, toggleChoice } from "@/lib/shared/labels";
import { DEMO_NOTICE, outfitToText, reportToText } from "@/lib/shared/report-text";
import { completeReport } from "../fixtures";

describe("複選規則（AT-04）", () => {
  it("不指定與其他選項互斥，超過上限不變，清空回到不指定", () => {
    expect(toggleChoice(["no_preference"], "minimal", 3)).toEqual(["minimal"]);
    expect(toggleChoice(["minimal", "korean"], "no_preference", 3)).toEqual(["no_preference"]);
    expect(toggleChoice(["a", "b", "c"], "d", 3)).toEqual(["a", "b", "c"]);
    expect(toggleChoice(["minimal"], "minimal", 3)).toEqual(["no_preference"]);
  });
  it("以 code point 計數", () => expect(countChars("衣👕")).toBe(2));
});

describe("文字匯出（AT-12）", () => {
  it("示範第一行就標示，且內容完整", () => {
    const report = demo.reportData as CompleteReport;
    const text = reportToText("demo", report);
    expect(text.split("\n")[0]).toContain(DEMO_NOTICE);
    for (const outfit of report.outfits) {
      expect(text).toContain(outfit.title);
      expect(text).toContain(outfit.alternative);
      for (const item of outfit.items) expect(text).toContain(item.wearingTip);
    }
    for (const item of report.shoppingList) expect(text).toContain(item.searchTerm);
    for (const line of [...report.limitations, ...report.nextSteps, ...report.adjustments]) expect(text).toContain(line);
    expect(outfitToText(report.outfits[0], "demo")).toContain(DEMO_NOTICE);
  });
  it("真實報告不含示範標示，也沒有網址", () => {
    const text = reportToText("live", completeReport());
    expect(text).not.toContain("示範報告");
    expect(text).not.toMatch(/blob:|https?:/);
  });
  it("沒有估價時說明清楚", () => {
    expect(priceText(null)).toBe("未估價");
    expect(priceText({ min: 500, max: 1500 })).toContain("非實際售價");
  });
});

describe("示意圖顏色", () => {
  const palette = [{ colorName: "深藍", hex: "#28394E", use: "main", rationale: "x" }] satisfies PaletteColor[];
  it("先用報告色盤，再用常見色名，認不得就不猜", () => {
    expect(colorFor("深藍或黑", palette)).toBe("#28394E");
    expect(colorFor("黑或白", [])).toBe("#2E302F");
    expect(colorFor("依喜好選擇", palette)).toBeNull();
  });
});

describe("設定（AT-14）", () => {
  const live = {
    APP_MODE: "live", OPENAI_API_KEY: "test-key", OPENAI_MODEL: "test-model",
    AI_PROVIDER_DISPLAY_NAME: "Test AI", AI_PROVIDER_PRIVACY_URL: "https://example.com/privacy",
  };
  it("預設是 demo，設定齊全才是 live", () => {
    expect(getConfig({}).mode).toBe("demo");
    expect(getConfig(live).mode).toBe("live");
    expect(getConfig({ ...live, STATIC_EXPORT: "1" }).mode).toBe("demo"); // 靜態版永遠不帶金鑰設定
  });
  it.each(["OPENAI_API_KEY", "OPENAI_MODEL", "AI_PROVIDER_DISPLAY_NAME", "AI_PROVIDER_PRIVACY_URL"])("缺 %s 就是 unavailable", (key) => {
    expect(getConfig({ ...live, [key]: "" }).mode).toBe("unavailable");
  });
  it("拒絕不安全的網址與不認識的 provider，逾時不超過 60 秒", () => {
    expect(getConfig({ ...live, AI_PROVIDER_PRIVACY_URL: "javascript:alert(1)" }).mode).toBe("unavailable");
    expect(getConfig({ ...live, OPENAI_BASE_URL: "http://evil.example" }).mode).toBe("unavailable");
    expect(getConfig({ ...live, AI_PROVIDER: "other" }).mode).toBe("unavailable");
    expect(getConfig({ ...live, AI_TIMEOUT_MS: "999999" })).toMatchObject({ live: { timeoutMs: 60_000 } });
  });
});

describe("限流（AT-19）", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("只計算 commit 的次數，時間窗過後恢復", () => {
    vi.useFakeTimers();
    const limiter = new RateLimiter();
    limiter.enter("a", 2, 1000).release(); // 沒有 commit，不扣次數
    for (let i = 0; i < 2; i++) {
      const slot = limiter.enter("a", 2, 1000);
      slot.commit();
      slot.release();
    }
    expect(() => limiter.enter("a", 2, 1000)).toThrow("RATE_LIMITED");
    vi.advanceTimersByTime(1001);
    expect(() => limiter.enter("a", 2, 1000)).not.toThrow();
  });
  it("同一來源一次一件，全域最多三件，釋放後可再進入", () => {
    const limiter = new RateLimiter();
    const slots = ["a", "b", "c"].map((client) => limiter.enter(client, 9, 1000));
    expect(() => limiter.enter("a", 9, 1000)).toThrow();
    expect(() => limiter.enter("d", 9, 1000)).toThrow();
    slots[0].release();
    expect(() => limiter.enter("d", 9, 1000)).not.toThrow();
  });
});
