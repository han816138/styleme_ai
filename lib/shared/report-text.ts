import type { AnalysisResponse, CompleteReport, Outfit } from "./contracts";
import { CATEGORY_LABELS, COLOR_USE_LABELS, CONFIDENCE_LABELS, FRAMEWORK_LABELS, priceText } from "./labels";

export const DEMO_NOTICE = "示範報告｜固定假資料，與你的照片無關";

const list = (items: string[]) => items.map((item) => `- ${item}`);

export function outfitToText(outfit: Outfit, mode: AnalysisResponse["mode"]): string {
  return [
    ...(mode === "demo" ? [`【${DEMO_NOTICE}】`] : []),
    `${outfit.title}（${outfit.occasion}，${outfit.style}）`,
    ...outfit.items.map(
      (item) => `- ${CATEGORY_LABELS[item.category]}：${item.name}，${item.color}，${item.cutOrMaterial}。穿法：${item.wearingTip}`,
    ),
    "搭配重點：",
    ...list(outfit.stylingTips),
    `為什麼這樣搭：${outfit.rationale}`,
    `替代方案：${outfit.alternative}`,
  ].join("\n");
}

export function reportToText(mode: AnalysisResponse["mode"], report: CompleteReport): string {
  const { styleFramework: framework } = report;
  const section = (title: string, lines: string[]) => ["", `■ ${title}`, ...lines];
  return [
    mode === "demo" ? `【${DEMO_NOTICE}】` : "【AI 參考建議】",
    "衣見自己 StyleMe AI 穿搭報告",
    "",
    report.summary,
    ...(report.photoQuality.issues.length ? section("照片限制", list(report.photoQuality.issues)) : []),
    ...section("看到的穿搭", list(report.observations)),
    ...section("可以這樣調整", list(report.adjustments)),
    ...section("剪裁試穿方向", [
      `${FRAMEWORK_LABELS[framework.primary]}（把握程度：${CONFIDENCE_LABELS[framework.confidence]}）`,
      ...list(framework.rationale),
      framework.limitations,
    ]),
    ...section(
      "推薦配色",
      report.palette.map((c) => `- ${c.colorName} ${c.hex}（${COLOR_USE_LABELS[c.use]}）：${c.rationale}`),
    ),
    ...report.outfits.flatMap((outfit, i) => section(`搭配 ${i + 1}`, [outfitToText(outfit, "live")])),
    ...section(
      "衣櫃與購物清單",
      report.shoppingList.map(
        (item) =>
          `- ${item.name}：${item.preferredCut}，${item.colorOrMaterial}。${item.purpose}\n  先找衣櫃：${item.closetAlternative}\n  搜尋詞：${item.searchTerm}\n  價格：${priceText(item.priceRangeNtd)}`,
      ),
    ),
    ...section("限制", list(report.limitations)),
    ...section("下一步", list(report.nextSteps)),
    "",
  ].join("\n");
}
