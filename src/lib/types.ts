export type Confidence = "low" | "medium" | "high";

export type PhotoTextAgreement =
  | "match"
  | "conflict"
  | "partial"
  | "no_text"
  | "no_photo";

export type IdentifiedFrom = "text" | "photo" | "both" | "manual";

export type Estimate = {
  foodName: string;
  portion: string;
  proteinG: number;
  carbsG: number;
  fatG: number;
  calories: number;
  confidence: Confidence;
  assumptions: string[];
  usdaEquivalent: string;
  photoTextAgreement: PhotoTextAgreement;
  notes: string;
  identifiedFrom: IdentifiedFrom;
};

export type LogEntry = Estimate & {
  id: string;
  createdAt: string;
  dayKey: string;
  inputText: string;
  thumbnail: string | null;
  userEdited: boolean;
  backfilled?: boolean;
};

export type DayTotals = {
  protein: number;
  carbs: number;
  fat: number;
  calories: number;
};
