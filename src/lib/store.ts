import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { DayTotals, LogEntry } from "./types";

const MAX_ENTRIES = 120;

type PersistShape = {
  entries: LogEntry[];
  proteinTarget: number;
};

type Store = PersistShape & {
  addEntry: (entry: LogEntry) => void;
  updateEntry: (id: string, patch: Partial<LogEntry>) => void;
  removeEntry: (id: string) => void;
  setProteinTarget: (grams: number) => void;
};

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function migrateEntry(raw: Record<string, unknown>): LogEntry {
  return {
    foodName: String(raw.foodName ?? "Unidentified food"),
    portion: String(raw.portion ?? ""),
    proteinG: asNumber(raw.proteinG),
    carbsG: asNumber(raw.carbsG),
    fatG: asNumber(raw.fatG),
    calories: Math.round(asNumber(raw.calories)),
    confidence:
      raw.confidence === "high" || raw.confidence === "medium"
        ? raw.confidence
        : "low",
    assumptions: Array.isArray(raw.assumptions)
      ? raw.assumptions.map(String)
      : [],
    usdaEquivalent: String(raw.usdaEquivalent ?? ""),
    photoTextAgreement:
      raw.photoTextAgreement === "match" ||
      raw.photoTextAgreement === "conflict" ||
      raw.photoTextAgreement === "partial" ||
      raw.photoTextAgreement === "no_text" ||
      raw.photoTextAgreement === "no_photo"
        ? raw.photoTextAgreement
        : "no_photo",
    notes: String(raw.notes ?? ""),
    identifiedFrom:
      raw.identifiedFrom === "text" ||
      raw.identifiedFrom === "photo" ||
      raw.identifiedFrom === "both" ||
      raw.identifiedFrom === "manual"
        ? raw.identifiedFrom
        : "manual",
    id: String(raw.id ?? ""),
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
    dayKey: String(raw.dayKey ?? ""),
    inputText: String(raw.inputText ?? ""),
    thumbnail: typeof raw.thumbnail === "string" ? raw.thumbnail : null,
    userEdited: Boolean(raw.userEdited),
  };
}

export const useLogStore = create<Store>()(
  persist(
    (set) => ({
      entries: [],
      proteinTarget: 0,
      addEntry: (entry) =>
        set((state) => ({
          entries: [entry, ...state.entries].slice(0, MAX_ENTRIES),
        })),
      updateEntry: (id, patch) =>
        set((state) => ({
          entries: state.entries.map((entry) =>
            entry.id === id ? { ...entry, ...patch } : entry,
          ),
        })),
      removeEntry: (id) =>
        set((state) => ({
          entries: state.entries.filter((entry) => entry.id !== id),
        })),
      setProteinTarget: (grams) =>
        set({ proteinTarget: Math.max(0, Math.round(grams)) }),
    }),
    {
      name: "gram-study-log",
      version: 2,
      partialize: (state) => ({
        entries: state.entries,
        proteinTarget: state.proteinTarget,
      }),
      migrate: (persisted, version) => {
        const data = (persisted ?? {}) as Partial<PersistShape>;
        const entries = Array.isArray(data.entries)
          ? data.entries.map((entry) =>
              migrateEntry(entry as unknown as Record<string, unknown>),
            )
          : [];
        return {
          entries,
          proteinTarget: asNumber(data.proteinTarget),
          ...(version < 2 ? {} : {}),
        };
      },
    },
  ),
);

export function sumDay(entries: LogEntry[]): DayTotals {
  return entries.reduce(
    (acc, entry) => {
      acc.protein += entry.proteinG;
      acc.carbs += entry.carbsG;
      acc.fat += entry.fatG;
      acc.calories += entry.calories;
      return acc;
    },
    { protein: 0, carbs: 0, fat: 0, calories: 0 },
  );
}

export function newEntryId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
