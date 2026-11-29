import { PenLine, Trash2 } from "lucide-react";
import { formatTime } from "@/lib/dates";
import type { LogEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

function grams(value: number): string {
  return String(Math.round(value));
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
              <div className="flex size-14 shrink-0 items-center justify-center rounded-sm text-subtle outline outline-1 -outline-offset-1 outline-ink/10">
                <PenLine className="size-5" strokeWidth={1.5} />
              </div>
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
                {entry.calories} cal
                {entry.identifiedFrom === "manual"
                  ? " · manual"
                  : entry.userEdited
                    ? " · edited"
                    : ""}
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
