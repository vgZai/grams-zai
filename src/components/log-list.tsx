import { Trash2 } from "lucide-react";
import { formatTime } from "@/lib/dates";
import type { LogEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

function grams(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1);
}

export function LogList({
  entries,
  onEdit,
  onDelete,
}: {
  entries: LogEntry[];
  onEdit: (entry: LogEntry) => void;
  onDelete: (id: string) => void;
}) {
  if (entries.length === 0) {
    return null;
  }

  return (
    <ul className="divide-y divide-border">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-start gap-2 py-4">
          <button
            type="button"
            onClick={() => onEdit(entry)}
            className="flex min-w-0 flex-1 items-start gap-3 rounded-md text-left hover:bg-ink/5"
          >
            {entry.thumbnail ? (
              <img
                src={entry.thumbnail}
                alt=""
                className="size-14 shrink-0 rounded-sm object-cover outline outline-1 -outline-offset-1 outline-ink/10"
              />
            ) : (
              <div className="size-14 shrink-0 rounded-sm bg-ink/5" />
            )}
            <div className="min-w-0 flex-1 py-0.5">
              <p className="truncate font-medium">{entry.foodName}</p>
              <p className="mt-0.5 truncate text-sm text-muted">
                {formatTime(entry.createdAt)}
                {" · "}
                {grams(entry.carbsG)}c
                {" · "}
                {grams(entry.proteinG)}p
                {" · "}
                {grams(entry.fatG)}f
                {" · "}
                {entry.calories} kcal
                {entry.userEdited ? " · edited" : ""}
                {entry.confidence === "low" ? " · low confidence" : ""}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onDelete(entry.id)}
            aria-label={`Delete ${entry.foodName}`}
            className={cn(
              "relative mt-1 size-5 shrink-0 text-subtle after:absolute after:top-1/2 after:left-1/2",
              "after:size-11 after:-translate-1/2 hover:text-danger",
            )}
          >
            <Trash2 className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
