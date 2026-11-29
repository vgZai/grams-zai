import { addDays, format, isToday, isYesterday, parseISO } from "date-fns";

export function dayKey(date: Date = new Date()): string {
  return format(date, "yyyy-MM-dd");
}

export function parseDayKey(key: string): Date {
  return parseISO(`${key}T12:00:00`);
}

export function shiftDayKey(key: string, days: number): string {
  return format(addDays(parseDayKey(key), days), "yyyy-MM-dd");
}

export function formatDayLabel(key: string): string {
  const date = parseDayKey(key);
  if (isToday(date) || key === dayKey()) return "Today";
  if (isYesterday(date) || key === dayKey(addDays(new Date(), -1))) {
    return "Yesterday";
  }
  return format(date, "EEE, MMM d");
}

export function formatTime(iso: string): string {
  return format(parseISO(iso), "h:mm a");
}

export function formatClock(iso: string): string {
  return format(parseISO(iso), "HH:mm");
}

export function atTimeOnDay(day: string, hhmm: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm);
  const date = parseDayKey(day);
  if (!match) return date.toISOString();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return date.toISOString();
}

export function defaultBackfillTime(
  day: string,
  entries: { createdAt: string; backfilled?: boolean }[],
): string {
  if (entries.some((entry) => !entry.backfilled)) {
    return format(new Date(), "HH:mm");
  }
  if (entries.length === 0) return "08:00";
  const latest = entries.reduce((a, b) =>
    a.createdAt > b.createdAt ? a : b,
  );
  const next = parseISO(latest.createdAt);
  next.setHours(next.getHours() + 4);
  if (format(next, "yyyy-MM-dd") !== day) return "23:59";
  return format(next, "HH:mm");
}
