import demo from "@/examples/analysis-response.json";
import type { CompleteReport, NeedsPhotoReport } from "@/lib/shared/contracts";

/** 每次回傳新的副本，讓測試可以任意改壞它。 */
export function completeReport(change: (report: CompleteReport) => void = () => {}): CompleteReport {
  const report = structuredClone(demo.reportData) as CompleteReport;
  report.summary = "以舒適的針織與直筒褲為基礎，做出三種不同輪廓。";
  report.photoQuality = { status: "usable", issues: [], retakeTips: [] };
  change(report);
  return report;
}

export const needsPhoto: NeedsPhotoReport = {
  status: "needs_better_photo",
  photoQuality: { status: "insufficient", issues: ["下半身沒有入鏡。"], retakeTips: ["把手機放遠一點，讓鞋子也入鏡。"] },
};
