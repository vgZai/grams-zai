import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dayKey as todayKey, formatDayLabel } from "@/lib/dates";
import type { DayTotals } from "@/lib/types";

function formatGrams(value: number): string {
  return String(Math.round(value));
}

export function DayHeader({
  dayKey,
  totals,
  target,
  onPrev,
  onNext,
  onToday,
  onSetTarget,
}: {
  dayKey: string;
  totals: DayTotals;
  target: number;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onSetTarget: () => void;
}) {
  const isToday = dayKey === todayKey();
  const remaining = target > 0 ? Math.round(target - totals.protein) : null;

  return (
    <header className="pt-0">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium tracking-wide text-muted uppercase">
          Gram
        </p>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Previous day"
            onClick={onPrev}
          >
            <ChevronLeft className="size-5" />
          </Button>
          <button
            type="button"
            className="min-w-24 text-center text-sm font-medium"
            aria-label={isToday ? "Today" : "Back to today"}
            onClick={() => {
              if (!isToday) onToday();
            }}
          >
            {formatDayLabel(dayKey)}
          </button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Next day"
            onClick={onNext}
            disabled={isToday}
          >
            <ChevronRight className="size-5" />
          </Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end">
        <div />
        <div className="grid grid-cols-3 items-end justify-items-center gap-x-3 sm:gap-x-7">
          <p className="font-display text-6xl leading-none tracking-tight tabular-nums sm:text-7xl">
            {formatGrams(totals.carbs)}
          </p>
          <p className="font-display text-[6.25rem] leading-[0.88] tracking-tight tabular-nums sm:text-9xl">
            {formatGrams(totals.protein)}
          </p>
          <p className="font-display text-6xl leading-none tracking-tight tabular-nums sm:text-7xl">
            {formatGrams(totals.fat)}
          </p>
          <p className="pt-1 text-xs font-medium tracking-wide text-muted">
            carbs
          </p>
          <p className="pt-1 text-xs font-medium tracking-wide text-muted">
            protein
          </p>
          <p className="pt-1 text-xs font-medium tracking-wide text-muted">
            fat
          </p>
        </div>
        <div className="justify-self-end text-right">
          <p className="font-display text-2xl leading-none tabular-nums">
            {Math.round(totals.calories)}
          </p>
          <p className="pt-1 text-xs font-medium tracking-wide text-muted">
            cal
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onSetTarget}
        className="mt-4 text-left text-sm text-muted"
      >
        {target > 0 ? (
          <span>
            Target {target} g
            {remaining === null ? null : (
              <>
                {" "}
                ·{" "}
                <span
                  className={remaining >= 0 ? "text-danger" : "text-primary"}
                >
                  {remaining >= 0
                    ? `${remaining} g remaining`
                    : `${Math.abs(remaining)} g over`}
                </span>
              </>
            )}
          </span>
        ) : (
          <span className="underline decoration-border-strong underline-offset-4">
            Set a daily protein target
          </span>
        )}
      </button>
    </header>
  );
}
