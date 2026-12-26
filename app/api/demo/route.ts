import demoReport from "@/examples/analysis-response.json";
import { json } from "@/lib/server/errors";

export const dynamic = "force-dynamic";

export function GET() {
  return json(demoReport);
}
