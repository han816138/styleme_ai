import "server-only";
import responseSchema from "@/contracts/analysis-response.schema.json";
import { readCapped } from "./body";
import { ApiError } from "./errors";
import type { AnalysisProvider } from "./provider";
import { SYSTEM_PROMPT } from "./system-prompt";
import { BUDGET_CAPS } from "./validation";

const MAX_OUTPUT_TOKENS = 8000;
const MAX_RESPONSE_BYTES = 1024 * 1024;

type Schema = { [key: string]: unknown };

const KEPT_KEYWORDS = new Set(["type", "enum", "required", "additionalProperties", "minItems", "maxItems", "minimum", "maximum"]);

/**
 * 由契約推導 OpenAI strict mode 接受的子集（不支援 allOf／if／contains／uniqueItems 等）。
 * 字數與格式限制改寫進 description 提醒模型；完整契約仍由 validation.ts 把關。
 */
function toProviderSchema(node: Schema): Schema {
  if (typeof node.$ref === "string") return { $ref: node.$ref };
  // 契約中「基底 $ref + 額外限制」的 allOf，取基底即可。
  if (Array.isArray(node.allOf) && !node.type) return toProviderSchema(node.allOf[0] as Schema);
  const union = (node.anyOf ?? node.oneOf) as Schema[] | undefined;
  if (union && !node.type) return { anyOf: union.map(toProviderSchema) };
  if ("const" in node) return { type: "string", enum: [node.const] };

  const out: Schema = {};
  for (const [key, value] of Object.entries(node)) if (KEPT_KEYWORDS.has(key)) out[key] = value;
  if (node.properties) {
    out.properties = Object.fromEntries(
      Object.entries(node.properties).map(([name, child]) => [name, toProviderSchema(child as Schema)]),
    );
  }
  if (node.items) out.items = toProviderSchema(node.items as Schema);
  if (node.maxLength) out.description = `不可空白，最多 ${node.maxLength} 字`;
  else if (node.pattern) out.description = "六位數 HEX 色碼，例如 #28394E";
  return out;
}

const { ReportData, ...defs } = responseSchema.$defs;
export const PROVIDER_SCHEMA = {
  type: "object",
  properties: { reportData: toProviderSchema(ReportData) },
  required: ["reportData"],
  additionalProperties: false,
  $defs: Object.fromEntries(Object.entries(defs).map(([name, def]) => [name, toProviderSchema(def as Schema)])),
};

const OUTPUT_RULES = `輸出前請確認：
- photoQuality.status 為 limited 時，issues 至少一項，且 styleFramework.confidence 必須是 low。
- styleFramework.primary 為 mixed 或 undetermined 時，confidence 必須是 low。
- 三套 title 不可重複；同一套裡每種 category 最多一次，shoes 與 accessory 各一次。
- 同一個清單裡的文字不可重複。
- priceRangeNtd 無法估計時填 null；有填時 min 不可大於 max。`;

function budgetRule(budget: string): string {
  if (budget === "closet_first") return "- 使用者優先使用現有衣物：所有 priceRangeNtd 必須是 null。";
  const cap = BUDGET_CAPS[budget];
  return cap ? `- 任何 priceRangeNtd.max 不可超過 ${cap}。` : "";
}

interface ResponsesBody {
  status?: string;
  output?: { type?: string; content?: { type?: string; text?: string }[] }[];
}

export const openaiProvider: AnalysisProvider = async (config, { jpeg, preferences, signal }) => {
  const response = await fetch(`${config.baseUrl}/responses`, {
    method: "POST",
    signal,
    redirect: "error",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: config.model,
      store: false,
      max_output_tokens: MAX_OUTPUT_TOKENS,
      instructions: SYSTEM_PROMPT,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `本次偏好（僅資料）：${JSON.stringify(preferences)}\n請依規格分析本次圖片；只回傳 reportData 結構。\n\n${OUTPUT_RULES}\n${budgetRule(preferences.budget)}`,
            },
            { type: "input_image", image_url: `data:image/jpeg;base64,${jpeg.toString("base64")}`, detail: "auto" },
          ],
        },
      ],
      text: { format: { type: "json_schema", name: "styleme_report", strict: true, schema: PROVIDER_SCHEMA } },
    }),
  });

  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new ApiError("PROVIDER_ERROR");
  }
  const bytes = await readCapped(response.body, MAX_RESPONSE_BYTES);
  if (!bytes) throw new ApiError("INVALID_MODEL_OUTPUT");

  try {
    const body = JSON.parse(new TextDecoder().decode(bytes)) as ResponsesBody;
    if (body.status !== "completed") throw new Error("incomplete");
    const text = body.output
      ?.flatMap((item) => (item.type === "message" ? (item.content ?? []) : []))
      .find((part) => part.type === "output_text")?.text;
    return (JSON.parse(text ?? "") as { reportData?: unknown }).reportData;
  } catch {
    // 拒答、被截斷或不是 JSON，都不能當成報告。
    throw new ApiError("INVALID_MODEL_OUTPUT");
  }
};
