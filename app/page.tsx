import demoReport from "@/examples/analysis-response.json";
import { Garments } from "@/components/Garments";
import { StyleMeApp } from "@/components/StyleMeApp";
import { getPageStatus } from "@/lib/server/config";
import type { CompleteReport } from "@/lib/shared/contracts";

export default async function Page() {
  const { outfits, palette } = demoReport.reportData as CompleteReport;
  return (
    <StyleMeApp
      status={await getPageStatus()}
      hero={<Garments items={outfits[0].items} palette={palette} label="示意圖：平鋪的針織上衣、直筒褲、外套、包包與平底鞋" />}
    />
  );
}
