import { create } from "zustand";
import { persist } from "zustand/middleware";
import { dayKey } from "./dates";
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
  importBackup: (incoming: {
    entries: unknown[];
    proteinTarget?: number;
  }) => number;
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
    backfilled: Boolean(raw.backfilled),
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
      importBackup: (incoming) => {
        let added = 0;
        set((state) => {
          const byId = new Map(state.entries.map((entry) => [entry.id, entry]));
          for (const raw of incoming.entries) {
            if (!raw || typeof raw !== "object") continue;
            const entry = migrateEntry(raw as Record<string, unknown>);
            if (!entry.id || byId.has(entry.id)) continue;
            byId.set(entry.id, entry);
            added += 1;
          }
          const entries = [...byId.values()]
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, MAX_ENTRIES);
          return {
            entries,
            proteinTarget:
              state.proteinTarget > 0
                ? state.proteinTarget
                : asNumber(incoming.proteinTarget),
          };
        });
        return added;
      },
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

export function populatedDailyCalories(entries: LogEntry[]): {
  days: number;
  calories: number;
} {
  const today = dayKey();
  const byDay = new Map<string, number>();
  for (const entry of entries) {
    if (!entry.dayKey || entry.dayKey === today) continue;
    byDay.set(entry.dayKey, (byDay.get(entry.dayKey) ?? 0) + entry.calories);
  }
  const days = byDay.size;
  if (days === 0) return { days: 0, calories: 0 };
  const totals = [...byDay.values()];
  let sum = 0;
  for (const calories of totals) sum += calories;
  if (days > 1) sum -= Math.min(...totals);
  const counted = days > 1 ? days - 1 : days;
  return { days, calories: Math.round(sum / counted) };
}

export function newEntryId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
