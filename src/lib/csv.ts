import { format, parseISO } from "date-fns";
import type { LogEntry } from "./types";

function cell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll(`"`, `""`)}"` : text;
}

export function entriesToCsv(entries: LogEntry[]): string {
  const header = [
    "date",
    "time_local",
    "food_name",
    "portion",
    "protein_g",
    "carbs_g",
    "fat_g",
    "calories",
    "confidence",
    "user_edited",
    "input_text",
    "usda_equivalent",
    "assumptions",
    "photo_text_agreement",
    "notes",
    "had_photo",
  ];
  const rows = [...entries]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((entry) => {
      const at = parseISO(entry.createdAt);
      return [
        format(at, "yyyy-MM-dd"),
        format(at, "HH:mm:ss"),
        entry.foodName,
        entry.portion,
        entry.proteinG.toFixed(1),
        entry.carbsG.toFixed(1),
        entry.fatG.toFixed(1),
        entry.calories,
        entry.confidence,
        entry.userEdited ? "yes" : "no",
        entry.inputText,
        entry.usdaEquivalent,
        entry.assumptions.join("; "),
        entry.photoTextAgreement,
        entry.notes,
        entry.thumbnail ? "yes" : "no",
      ]
        .map(cell)
        .join(",");
    });
  return [header.join(","), ...rows].join("\n");
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
