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
