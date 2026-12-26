import type { Category, CompleteReport, PaletteColor, Preferences } from "./contracts";

type Options<T extends string> = readonly (readonly [T, string])[];

export const OCCASIONS: Options<Preferences["occasion"]> = [
  ["no_preference", "不指定"], ["daily", "日常"], ["work", "通勤職場"], ["date", "約會聚餐"], ["formal", "正式"], ["travel", "旅行"],
];
export const STYLES: Options<Preferences["styles"][number]> = [
  ["no_preference", "不指定"], ["minimal", "簡約"], ["japanese", "日系"], ["korean", "韓系"], ["elegant", "優雅"],
  ["street", "街頭"], ["classic", "經典"], ["sporty", "運動休閒"], ["creative", "個性"],
];
export const FITS: Options<Preferences["fit"]> = [
  ["no_preference", "不指定"], ["relaxed", "寬鬆舒適"], ["regular", "適中"], ["structured", "俐落挺版"],
];
export const SEASONS: Options<Preferences["season"]> = [
  ["no_preference", "不指定"], ["spring_summer", "春夏"], ["autumn_winter", "秋冬"], ["all_season", "四季"],
];
export const BUDGETS: Options<Preferences["budget"]> = [
  ["no_preference", "不指定"], ["closet_first", "優先使用現有衣物"], ["under_1500", "NT$1,500 以下"],
  ["1500_3000", "NT$1,500–3,000"], ["3000_6000", "NT$3,000–6,000"], ["above_6000", "NT$6,000 以上"],
];
export const GOALS: Options<Preferences["goals"][number]> = [
  ["no_preference", "不指定"], ["comfort", "好活動"], ["polish", "整體俐落"], ["color", "色彩搭配"],
  ["balance", "視覺比例"], ["explore", "嘗試新風格"],
];

export const MAX_STYLES = 3;
export const MAX_GOALS = 2;
export const MAX_NOTES = 200;

export const DEFAULT_PREFERENCES: Preferences = {
  occasion: "no_preference",
  styles: ["no_preference"],
  fit: "no_preference",
  season: "no_preference",
  budget: "no_preference",
  goals: ["no_preference"],
  notes: "",
};

export const CATEGORY_LABELS: Record<Category, string> = {
  top: "上衣", bottom: "下身", onepiece: "洋裝", outer: "外套", shoes: "鞋", accessory: "配件",
};
export const COLOR_USE_LABELS: Record<PaletteColor["use"], string> = {
  main: "主色", base: "基底色", accent: "點綴色", accessory: "配件色",
};
export const FRAMEWORK_LABELS: Record<CompleteReport["styleFramework"]["primary"], string> = {
  straight: "直線型參考", wave: "波浪型參考", natural: "自然型參考", mixed: "混合參考", undetermined: "暫不分類",
};
export const CONFIDENCE_LABELS = { low: "低", medium: "中" } as const;
export const QUALITY_LABELS = { usable: "可用", limited: "有限制", insufficient: "不足" } as const;

/** 與 JSON Schema 的 maxLength 一致，以 Unicode code point 計數。 */
export const countChars = (text: string) => [...text].length;

/** 複選規則：「不指定」與其他選項互斥，超過上限時維持原狀，全部取消則回到「不指定」。 */
export function toggleChoice<T extends string>(current: T[], value: T, max: number): T[] {
  const none = "no_preference" as T;
  if (value === none) return [none];
  const chosen = current.filter((item) => item !== none);
  if (chosen.includes(value)) {
    const rest = chosen.filter((item) => item !== value);
    return rest.length ? rest : [none];
  }
  return chosen.length >= max ? current : [...chosen, value];
}

export function priceText(price: { min: number; max: number } | null): string {
  if (!price) return "未估價";
  return `估計 NT$${price.min.toLocaleString("en-US")}–${price.max.toLocaleString("en-US")}（非實際售價）`;
}
