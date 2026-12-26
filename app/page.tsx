import demoReport from "@/examples/analysis-response.json";
import { Garments } from "@/components/Garments";
import { StyleMeApp } from "@/components/StyleMeApp";
import { getStatus } from "@/lib/server/config";
import type { CompleteReport } from "@/lib/shared/contracts";

export const dynamic = "force-dynamic";

export default function Page() {
  const { outfits, palette } = demoReport.reportData as CompleteReport;
  return (
    <StyleMeApp
      status={getStatus()}
      hero={<Garments items={outfits[0].items} palette={palette} label="示意圖：平鋪的針織上衣、直筒褲、外套、包包與平底鞋" />}
    />
  );
}
