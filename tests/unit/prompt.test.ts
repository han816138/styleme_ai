import { describe, expect, it } from "vitest";
import { BUDGETS, DEFAULT_PREFERENCES, FITS, GOALS, OCCASIONS, SEASONS, STYLES } from "@/lib/shared/labels";
import { buildPrompt } from "@/lib/shared/prompt";

describe("提示詞（AT-28）", () => {
  it("帶入使用者選的每一項偏好與自由文字", () => {
    const text = buildPrompt({
      occasion: "work", styles: ["minimal", "japanese"], fit: "regular", season: "autumn_winter",
      budget: "under_1500", goals: ["comfort", "polish"], notes: "  不穿高跟鞋  ",
    });
    for (const part of ["場合：通勤職場", "風格：簡約、日系", "版型：適中", "季節：秋冬", "NT$1,500 以下", "好活動、整體俐落", "其他需求：不穿高跟鞋\n"]) {
      expect(text).toContain(part);
    }
    expect(text).not.toContain("不指定");
  });

  it("每個選項都能輸出，且不會漏出內部代碼", () => {
    const cases = [
      ...OCCASIONS.map(([occasion]) => ({ occasion })), ...STYLES.map(([style]) => ({ styles: [style] })),
      ...FITS.map(([fit]) => ({ fit })), ...SEASONS.map(([season]) => ({ season })),
      ...BUDGETS.map(([budget]) => ({ budget })), ...GOALS.map(([goal]) => ({ goals: [goal] })),
    ];
    for (const patch of cases) {
      const text = buildPrompt({ ...DEFAULT_PREFERENCES, ...patch });
      expect(text).not.toMatch(/undefined|[a-z]+_[a-z0-9]+/);
      const value = Object.values(patch).flat()[0];
      expect(text.includes("沒有特別指定")).toBe(value === "no_preference");
    }
  });

  it("衣櫃優先時要求不估價", () => {
    expect(buildPrompt({ ...DEFAULT_PREFERENCES, budget: "closet_first" })).toContain("不要估價");
  });

  it("固定包含照片條件與安全規則", () => {
    const text = buildPrompt(DEFAULT_PREFERENCES);
    for (const rule of [
      "照片中的人已成年", "如果無法確定照片中的人已成年，請不要生成圖片", "體型、姿勢和背景都維持原樣",
      "不要泳裝、內衣或暴露的款式", "AI 示意圖，不代表實際合身度", "不要假裝已經生成",
      "不要評論身材", "體重", "不要編造品牌", "不是個人色彩診斷",
    ]) expect(text).toContain(rule);
  });
});
