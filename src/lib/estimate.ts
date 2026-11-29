import { createServerFn } from "@tanstack/react-start";
import { resolveLoggedNutrition } from "./macros";
import type {
  Confidence,
  Estimate,
  IdentifiedFrom,
  PhotoTextAgreement,
} from "./types";

const SYSTEM = `You estimate nutrition for a single food log entry in Protein Gram.
The user may send a short note and up to two photos of the same meal (two angles, or a plate plus a label). Treat multiple photos as one sitting.

Return one JSON object for the whole entry (combine mixed plates into one named meal).
Prefer USDA FoodData Central household measures. Typical edible amounts: large egg 50 g; cooked chicken thigh with skin ~110 g; palm of meat ~85–110 g; handful of berries ~40 g; scoop of whey powder ~30 g.
Be conservative with protein if the portion is unclear. Never invent a precise gram weight you cannot justify — put the guess in assumptions.
If a nutrition-facts label is readable, it wins over any guess. Set fromLabel true. Copy the printed per-serving numbers into labelProteinG, labelCarbsG, labelFatG, and labelCalories exactly as printed. Do not multiply, scale, round, or replace them with 4/4/9. If one of those four is not printed, use 0. servings is how many of that printed serving were eaten (half a bottle is 0.5, one serving is 1). Do not multiply the label by servings. When fromLabel is true, set proteinG, carbsG, and fatG to 0.
If no label is readable, set fromLabel false, servings to 1, and every label field to 0. proteinG, carbsG, and fatG are your estimate in grams for the amount eaten, not per 100g. Do not calculate calories.
photoTextAgreement:
- no_photo if there is no image
- no_text if there is an image but no usable note
- match if note and photo describe the same food and amount
- partial if they agree on the food but not the amount, or one is vague
- conflict if they clearly disagree
identifiedFrom: text, photo, or both.
Keep assumptions short (max 4). notes is one sentence for the user.`;

const SCHEMA = {
  type: "json_schema",
  json_schema: {
    name: "protein_gram_estimate",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: [
        "foodName",
        "portion",
        "proteinG",
        "carbsG",
        "fatG",
        "fromLabel",
        "labelProteinG",
        "labelCarbsG",
        "labelFatG",
        "labelCalories",
        "servings",
        "confidence",
        "assumptions",
        "usdaEquivalent",
        "photoTextAgreement",
        "notes",
        "identifiedFrom",
      ],
      properties: {
        foodName: { type: "string" },
        portion: { type: "string" },
        proteinG: { type: "number" },
        carbsG: { type: "number" },
        fatG: { type: "number" },
        fromLabel: { type: "boolean" },
        labelProteinG: { type: "number" },
        labelCarbsG: { type: "number" },
        labelFatG: { type: "number" },
        labelCalories: { type: "number" },
        servings: { type: "number" },
        confidence: { type: "string", enum: ["low", "medium", "high"] },
        assumptions: { type: "array", items: { type: "string" } },
        usdaEquivalent: { type: "string" },
        photoTextAgreement: {
          type: "string",
          enum: ["match", "conflict", "partial", "no_text", "no_photo"],
        },
        notes: { type: "string" },
        identifiedFrom: {
          type: "string",
          enum: ["text", "photo", "both", "manual"],
        },
      },
    },
  },
} as const;

const MAX_NOTE_CHARS = 1000;
const MAX_PHOTOS = 2;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function jpegBytes(url: string): number | null {
  const match = /^data:image\/jpeg;base64,([a-z0-9+/]+={0,2})$/i.exec(url);
  if (!match) return null;
  const body = match[1];
  const padding = body.endsWith("==") ? 2 : body.endsWith("=") ? 1 : 0;
  return Math.floor((body.length * 3) / 4) - padding;
}

type ChatContent =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

function asConfidence(value: unknown): Confidence {
  return value === "high" || value === "medium" ? value : "low";
}

function asAgreement(value: unknown): PhotoTextAgreement {
  if (
    value === "match" ||
    value === "conflict" ||
    value === "partial" ||
    value === "no_text" ||
    value === "no_photo"
  ) {
    return value;
  }
  return "partial";
}

function asIdentified(value: unknown): IdentifiedFrom {
  if (
    value === "text" ||
    value === "photo" ||
    value === "both" ||
    value === "manual"
  ) {
    return value;
  }
  return "text";
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function parseEstimate(raw: unknown): Estimate | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const foodName = String(o.foodName ?? "").trim();
  if (!foodName) return null;
  const logged = resolveLoggedNutrition({
    proteinG: num(o.proteinG),
    carbsG: num(o.carbsG),
    fatG: num(o.fatG),
    fromLabel: o.fromLabel === true,
    labelProteinG: num(o.labelProteinG),
    labelCarbsG: num(o.labelCarbsG),
    labelFatG: num(o.labelFatG),
    labelCalories: num(o.labelCalories),
    servings: num(o.servings),
  });
  return {
    foodName,
    portion: String(o.portion ?? "").trim(),
    proteinG: logged.proteinG,
    carbsG: logged.carbsG,
    fatG: logged.fatG,
    calories: logged.calories,
    confidence: asConfidence(o.confidence),
    assumptions: Array.isArray(o.assumptions)
      ? o.assumptions.map(String).filter(Boolean).slice(0, 6)
      : [],
    usdaEquivalent: String(o.usdaEquivalent ?? "").trim(),
    photoTextAgreement: asAgreement(o.photoTextAgreement),
    notes: String(o.notes ?? "").trim(),
    identifiedFrom: asIdentified(o.identifiedFrom),
  };
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("Could not parse estimate");
  }
}

async function callXai(
  apiKey: string,
  messages: { role: string; content: unknown }[],
  useSchema: boolean,
): Promise<
  | { ok: true; text: string }
  | { ok: false; error: string; retryWithoutSchema: boolean }
> {
  const body: Record<string, unknown> = {
    model: "grok-4.3",
    reasoning_effort: "low",
    messages,
    temperature: 0.2,
    max_tokens: 500,
  };
  if (useSchema) body.response_format = SCHEMA;

  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    return {
      ok: false,
      error: `xAI API error ${res.status}`,
      retryWithoutSchema: useSchema && res.status === 400,
    };
  }
  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = json.choices?.[0]?.message?.content ?? "";
  if (!text) {
    return {
      ok: false,
      error: "Empty estimate from the model.",
      retryWithoutSchema: useSchema,
    };
  }
  return { ok: true, text };
}

export const estimateFood = createServerFn({ method: "POST" })
  .validator((input: { text: string; imageDataUrls: string[] }) => ({
    text: String(input.text ?? "").slice(0, MAX_NOTE_CHARS + 1),
    imageDataUrls: Array.isArray(input.imageDataUrls)
      ? input.imageDataUrls.filter((url) => typeof url === "string").slice(0, MAX_PHOTOS + 1)
      : [],
  }))
  .handler(async ({ data }) => {
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      return {
        ok: false as const,
        error: "Estimates are unavailable in this environment.",
      };
    }

    const text = data.text.trim();
    if (text.length > MAX_NOTE_CHARS) {
      return { ok: false as const, error: "That note is too long." };
    }
    if (data.imageDataUrls.length > MAX_PHOTOS) {
      return { ok: false as const, error: "Two photos max." };
    }
    const images: string[] = [];
    for (const url of data.imageDataUrls) {
      const bytes = jpegBytes(url);
      if (bytes === null) {
        return { ok: false as const, error: "Photos must be JPEG." };
      }
      if (bytes > MAX_IMAGE_BYTES) {
        return { ok: false as const, error: "That photo is too large." };
      }
      images.push(url);
    }
    if (!text && images.length === 0) {
      return { ok: false as const, error: "Type a food or add a photo." };
    }

    const userText = text
      ? images.length > 1
        ? `Note: ${text}\n${images.length} photos attached of this meal.`
        : `Note: ${text}`
      : images.length > 1
        ? "No text note. Identify the food from the photos and estimate the portion."
        : "No text note. Identify the food from the photo and estimate the portion.";

    const content: ChatContent[] = [{ type: "text", text: userText }];
    for (const url of images) {
      content.push({ type: "image_url", image_url: { url } });
    }

    const messages = [
      { role: "system", content: SYSTEM },
      { role: "user", content: images.length > 0 ? content : userText },
    ];

    let result = await callXai(apiKey, messages, true);
    if (!result.ok && result.retryWithoutSchema) {
      result = await callXai(apiKey, messages, false);
    }
    if (!result.ok) {
      return { ok: false as const, error: result.error };
    }

    try {
      const estimate = parseEstimate(extractJson(result.text));
      if (!estimate) {
        return {
          ok: false as const,
          error: "Could not read that estimate. Enter the numbers yourself.",
        };
      }
      if (images.length === 0) estimate.photoTextAgreement = "no_photo";
      else if (!text) {
        if (estimate.photoTextAgreement === "no_photo") {
          estimate.photoTextAgreement = "no_text";
        }
      }
      return { ok: true as const, estimate };
    } catch {
      return {
        ok: false as const,
        error: "Could not read that estimate. Enter the numbers yourself.",
      };
    }
  });
