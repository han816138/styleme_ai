import "server-only";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import requestSchema from "@/contracts/analysis-request.schema.json";
import responseSchema from "@/contracts/analysis-response.schema.json";
import type { AnalysisResponse, Preferences, ReportData } from "@/lib/shared/contracts";

// 契約用了 ajv 嚴格模式不接受、但合乎 JSON Schema 的寫法。
const ajv = new Ajv2020({ strict: false });
addFormats(ajv);
ajv.addSchema(responseSchema, "response");

export const isPreferences = ajv.compile<Preferences>(requestSchema);
export const isAnalysisResponse = ajv.compile<AnalysisResponse>({ $ref: "response" });
const isReportData = ajv.compile<ReportData>({ $ref: "response#/$defs/ReportData" });

export const BUDGET_CAPS: Record<string, number | undefined> = {
  under_1500: 1500,
  "1500_3000": 3000,
  "3000_6000": 6000,
};

// 不論前後文都不該出現：標記語言、連結、聯絡資訊、身體數值或年齡。
const FORBIDDEN = [
  /<\/?[a-z!][^>]*>/i,
  /```|\[[^\]]*\]\([^)]*\)|\*\*[^*]+\*\*/,
  /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|tw|shop|io|co|jp)\b/i,
  /[\w.+-]+@[\w-]+\.\w+/,
  /09\d{2}-?\d{3}-?\d{3}/,
  /(身高|體重|體脂|胸圍|臀圍|肩寬|BMI)[^。；！？\n]{0,10}\d/i,
  /\d+\s*(歲|公斤|kg\b)/i,
];

// 只在肯定語氣時違規；「不推斷體重」「不需要減重」這類說明屬正常內容。
const SENSITIVE =
  /體重|BMI|體脂|減重|減肥|節食|瘦身|變瘦|顯瘦|太胖|肥胖|臃腫|(遮|藏|掩飾|修飾)[^，。]{0,4}(缺點|缺陷)|身材(不好|不佳|差)|懷孕|孕婦|種族|族裔|性傾向|性別認同|顯年輕|顯老|(外表|外貌|個人)吸引力|(春|夏|秋|冬)季型/i;
const NEGATION = /不|無|勿|非|沒有|避免/;

/** 防守層，無法辨識所有問題內容；仍需人工抽查（docs/04 第 5 節）。 */
export function isSafeText(text: string): boolean {
  if (FORBIDDEN.some((pattern) => pattern.test(text))) return false;
  return text.split(/[。；！？\n]/).every((sentence) => !SENSITIVE.test(sentence) || NEGATION.test(sentence));
}

function allStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  return value && typeof value === "object" ? Object.values(value).flatMap(allStrings) : [];
}

/** 契約加上 docs/04 第 5 節的語意檢查；不合格回傳 null，不修補也不以範例代替。 */
export function validateReport(data: unknown, preferences: Preferences): ReportData | null {
  if (!isReportData(data) || !allStrings(data).every(isSafeText)) return null;
  if (data.status === "needs_better_photo") return data;

  const titles = new Set(data.outfits.map((outfit) => outfit.title.trim()));
  if (titles.size !== data.outfits.length) return null;

  // 換了標題但單品完全相同，仍是同一套。
  const combos = new Set(data.outfits.map((o) => o.items.map((i) => `${i.category}:${i.name.trim()}`).sort().join("|")));
  if (combos.size !== data.outfits.length) return null;

  const cap = BUDGET_CAPS[preferences.budget] ?? Infinity;
  const pricesValid = data.shoppingList.every(({ priceRangeNtd: price }) =>
    price === null || (preferences.budget !== "closet_first" && price.min <= price.max && price.max <= cap),
  );
  return pricesValid ? data : null;
}
