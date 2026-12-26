// 型別對應 contracts/*.schema.json；執行期驗證以 JSON Schema 為準（lib/server/validation.ts）。
export const CONSENT_POLICY_VERSION = "v1.0";

export type Occasion = "daily" | "work" | "date" | "formal" | "travel" | "no_preference";
export type Style =
  | "minimal" | "japanese" | "korean" | "elegant" | "street" | "classic" | "sporty" | "creative" | "no_preference";
export type Fit = "relaxed" | "regular" | "structured" | "no_preference";
export type Season = "spring_summer" | "autumn_winter" | "all_season" | "no_preference";
export type Budget = "closet_first" | "under_1500" | "1500_3000" | "3000_6000" | "above_6000" | "no_preference";
export type Goal = "comfort" | "polish" | "color" | "balance" | "explore" | "no_preference";

export interface Preferences {
  occasion: Occasion;
  styles: Style[];
  fit: Fit;
  season: Season;
  budget: Budget;
  goals: Goal[];
  notes: string;
}

export type Category = "top" | "bottom" | "onepiece" | "outer" | "shoes" | "accessory";

export interface OutfitItem {
  category: Category;
  name: string;
  color: string;
  cutOrMaterial: string;
  wearingTip: string;
}

export interface Outfit {
  title: string;
  occasion: string;
  style: string;
  items: OutfitItem[];
  stylingTips: string[];
  rationale: string;
  alternative: string;
}

export interface PaletteColor {
  colorName: string;
  hex: string;
  use: "main" | "base" | "accent" | "accessory";
  rationale: string;
}

export interface ShoppingItem {
  name: string;
  preferredCut: string;
  colorOrMaterial: string;
  purpose: string;
  searchTerm: string;
  priceRangeNtd: { min: number; max: number } | null;
  closetAlternative: string;
}

export interface CompleteReport {
  status: "complete";
  photoQuality: { status: "usable" | "limited"; issues: string[]; retakeTips: string[] };
  summary: string;
  observations: string[];
  adjustments: string[];
  styleFramework: {
    primary: "straight" | "wave" | "natural" | "mixed" | "undetermined";
    confidence: "low" | "medium";
    rationale: string[];
    limitations: string;
  };
  palette: PaletteColor[];
  outfits: Outfit[];
  shoppingList: ShoppingItem[];
  limitations: string[];
  nextSteps: string[];
}

export interface NeedsPhotoReport {
  status: "needs_better_photo";
  photoQuality: { status: "insufficient"; issues: string[]; retakeTips: string[] };
}

export type ReportData = CompleteReport | NeedsPhotoReport;

export interface AnalysisResponse {
  mode: "demo" | "live";
  reportId: string;
  createdAt: string;
  reportData: ReportData;
}

export type ErrorCode =
  | "INVALID_REQUEST" | "CONSENT_REQUIRED" | "INVALID_IMAGE" | "PAYLOAD_TOO_LARGE" | "UNSUPPORTED_IMAGE"
  | "RATE_LIMITED" | "PROVIDER_ERROR" | "INVALID_MODEL_OUTPUT" | "MODE_UNAVAILABLE" | "PROVIDER_NOT_CONFIGURED"
  | "PROVIDER_TIMEOUT" | "INTERNAL_ERROR";

export interface ErrorResponse {
  error: { code: ErrorCode; message: string; retryable: boolean; requestId: string };
}

export interface StatusResponse {
  mode: "demo" | "live" | "unavailable";
  configured: boolean;
  providerName: string | null;
  providerPrivacyUrl: string | null;
  consentPolicyVersion: string;
}
