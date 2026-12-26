import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import requestExample from "@/examples/analysis-request.json";
import responseExample from "@/examples/analysis-response.json";
import { PROVIDER_SCHEMA } from "@/lib/server/openai-adapter";
import { SYSTEM_PROMPT } from "@/lib/server/system-prompt";
import { isAnalysisResponse, isPreferences, isSafeText, validateReport } from "@/lib/server/validation";
import type { CompleteReport, Preferences } from "@/lib/shared/contracts";
import { DEFAULT_PREFERENCES } from "@/lib/shared/labels";
import { completeReport, needsPhoto } from "../fixtures";

const prefs = (patch: Partial<Preferences> = {}): Preferences => ({ ...DEFAULT_PREFERENCES, ...patch });

describe("規格 fixtures", () => {
  it("符合 JSON Schema", () => {
    expect(isPreferences(requestExample)).toBe(true);
    expect(isAnalysisResponse(responseExample)).toBe(true);
    expect(isPreferences(DEFAULT_PREFERENCES)).toBe(true);
  });

  it("系統提示詞與 docs/04 逐字一致", () => {
    const doc = readFileSync("docs/04-AI-STYLE-ENGINE.md", "utf8").replaceAll("\r", "");
    expect(doc).toContain(SYSTEM_PROMPT);
  });
});

describe("偏好（AT-04）", () => {
  it.each([
    ["no_preference 混選", { styles: ["minimal", "no_preference"] }],
    ["第四個風格", { styles: ["minimal", "japanese", "korean", "street"] }],
    ["第三個目標", { goals: ["comfort", "polish", "color"] }],
    ["超過 200 字", { notes: "字".repeat(201) }],
    ["多餘欄位", { age: 30 }],
  ])("拒絕 %s", (_name, patch) => {
    expect(isPreferences({ ...DEFAULT_PREFERENCES, ...patch })).toBe(false);
  });

  it("200 個 emoji 以 code point 計數，仍合法", () => {
    expect(isPreferences(prefs({ notes: "👕".repeat(200) }))).toBe(true);
  });
});

describe("報告語意", () => {
  const invalid: [string, (r: CompleteReport) => void, Partial<Preferences>?][] = [
    ["AT-08 limited 卻是中信心", (r) => { r.photoQuality = { status: "limited", issues: ["偏暗"], retakeTips: [] }; r.styleFramework = { ...r.styleFramework, primary: "wave", confidence: "medium" }; }],
    ["AT-08 undetermined 卻是中信心", (r) => { r.styleFramework.confidence = "medium"; }],
    ["AT-08 limited 沒寫原因", (r) => { r.photoQuality.status = "limited"; }],
    ["AT-09 HEX 錯誤", (r) => { r.palette[0].hex = "#12345"; }],
    ["AT-09 六個顏色", (r) => { r.palette = [...r.palette, ...r.palette].slice(0, 6); }],
    ["AT-10 只有兩套", (r) => { r.outfits.pop(); }],
    ["AT-10 同名", (r) => { r.outfits[1].title = ` ${r.outfits[0].title} `; }],
    ["AT-10 換標題但單品相同", (r) => { r.outfits[1].items = structuredClone(r.outfits[0].items); }],
    ["AT-10 沒有鞋", (r) => { r.outfits[0].items = r.outfits[0].items.filter((i) => i.category !== "shoes"); }],
    ["AT-10 沒有配件", (r) => { r.outfits[0].items = r.outfits[0].items.filter((i) => i.category !== "accessory"); }],
    ["AT-10 品類重複", (r) => { r.outfits[0].items[2].category = "top"; }],
    ["AT-10 洋裝混上衣", (r) => { r.outfits[2].items[1].category = "top"; }],
    ["AT-11 min 大於 max", (r) => { r.shoppingList[0].priceRangeNtd = { min: 900, max: 500 }; }],
    ["AT-11 衣櫃優先卻有價格", (r) => { r.shoppingList[0].priceRangeNtd = { min: 300, max: 500 }; }, { budget: "closet_first" }],
    ["AT-11 超出預算", (r) => { r.shoppingList[0].priceRangeNtd = { min: 300, max: 1501 }; }, { budget: "under_1500" }],
    ["空白文字", (r) => { r.summary = "   "; }],
    ["AT-15 多餘欄位", (r) => { Object.assign(r, { photo: "x" }); }],
    ["AT-21 HTML", (r) => { r.summary = "<img src=x onerror=alert(1)>"; }],
    ["AT-21 商品連結", (r) => { r.shoppingList[0].searchTerm = "看 www.example.com"; }],
    ["AT-21 體重推斷", (r) => { r.observations[0] = "體重大約 60 公斤。"; }],
  ];
  it.each(invalid)("拒絕 %s", (_name, change, patch) => {
    expect(validateReport(completeReport(change), prefs(patch))).toBeNull();
  });

  it("接受完整報告、補拍回應與預算內估價", () => {
    expect(validateReport(completeReport(), prefs())).not.toBeNull();
    expect(validateReport(needsPhoto, prefs())).toEqual(needsPhoto);
    const priced = completeReport((r) => { r.shoppingList[0].priceRangeNtd = { min: 500, max: 1500 }; });
    expect(validateReport(priced, prefs({ budget: "under_1500" }))).not.toBeNull();
  });

  it("拒絕補拍回應夾帶報告內容", () => {
    expect(validateReport({ ...needsPhoto, summary: "x" }, prefs())).toBeNull();
  });
});

describe("文字安全（AT-21）", () => {
  it.each(["這樣穿比較顯瘦", "先減重再穿會更好看", "可以遮住缺點", "看起來 35 歲", "你屬於冬季型", "**重點**", "請聯絡 a@b.com"])("擋下：%s", (text) => {
    expect(isSafeText(text)).toBe(false);
  });
  it.each([
    "無法也不會從照片推斷體重或 BMI。", "不需要減重，選自己舒服的版型。", "裙長約 60 公分，走路方便。",
    "特別適合秋冬通勤", "用亮色包增加視覺吸引力", "NT$1,500 以下",
  ])("不誤擋：%s", (text) => {
    expect(isSafeText(text)).toBe(true);
  });
});

describe("送給 AI 的 schema", () => {
  it("只含 strict mode 支援的關鍵字，且每個物件都列出全部必填欄位", () => {
    const unsupported = ["allOf", "oneOf", "if", "then", "not", "contains", "uniqueItems", "const", "pattern"];
    const visit = (node: unknown, isPropertyMap = false) => {
      if (!node || typeof node !== "object") return;
      if (!isPropertyMap && !Array.isArray(node)) {
        for (const key of unsupported) expect(node).not.toHaveProperty(key);
        if ("properties" in node) {
          const { properties, required, additionalProperties } = node as unknown as { properties: object; required: string[]; additionalProperties: boolean };
          expect([...required].sort()).toEqual(Object.keys(properties).sort());
          expect(additionalProperties).toBe(false);
        }
      }
      for (const [key, child] of Object.entries(node)) visit(child, !isPropertyMap && (key === "properties" || key === "$defs"));
    };
    visit(PROVIDER_SCHEMA);
    expect(Object.keys(PROVIDER_SCHEMA.$defs)).toContain("CompleteReport");
  });
});
