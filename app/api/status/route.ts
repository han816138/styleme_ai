import { getStatus } from "@/lib/server/config";
import { json } from "@/lib/server/errors";

export const dynamic = "force-dynamic";

export function GET() {
  return json(getStatus());
}
