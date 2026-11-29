import type { LogEntry } from "./types";

export type GramBackup = {
  app: "gram";
  version: 2;
  exportedAt: string;
  proteinTarget: number;
  entries: LogEntry[];
};

export function buildBackup(
  entries: LogEntry[],
  proteinTarget: number,
): GramBackup {
  return {
    app: "gram",
    version: 2,
    exportedAt: new Date().toISOString(),
    proteinTarget,
    entries,
  };
}

export function parseBackup(raw: unknown): {
  entries: unknown[];
  proteinTarget: number;
} | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.app !== "gram" || !Array.isArray(o.entries)) return null;
  const proteinTarget =
    typeof o.proteinTarget === "number" && Number.isFinite(o.proteinTarget)
      ? o.proteinTarget
      : 0;
  return { entries: o.entries, proteinTarget };
}

export function downloadBackup(backup: GramBackup) {
  const blob = new Blob([JSON.stringify(backup)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "gram-backup.json";
  a.click();
  URL.revokeObjectURL(url);
}
