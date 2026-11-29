import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { caloriesFromMacros } from "@/lib/macros";
import { cn } from "@/lib/utils";

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted">{label}</span>
      <input
        inputMode="decimal"
        step="0.1"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "mt-1 h-14 w-full rounded-md bg-bg px-3 font-display text-2xl tracking-tight text-ink",
          "shadow-[var(--shadow-input)] focus:ring-2 focus:ring-primary/30 focus:outline-none tabular-nums",
        )}
      />
    </label>
  );
}

function parseGrams(value: string): number | null {
  if (value.trim() === "") return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 10) / 10;
}

export function ManualDialog({
  defaultTime = null,
  onCancel,
  onSave,
}: {
  defaultTime?: string | null;
  onCancel: () => void;
  onSave: (macros: {
    proteinG: number;
    carbsG: number;
    fatG: number;
    calories: number;
    eatenAt?: string;
    foodName: string;
  }) => void;
}) {
  const [name, setName] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [time, setTime] = useState(defaultTime ?? "");

  const parsed = useMemo(() => {
    const proteinG = parseGrams(protein);
    const carbsG = parseGrams(carbs);
    const fatG = parseGrams(fat);
    if (proteinG === null || carbsG === null || fatG === null) return null;
    if (defaultTime !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
    const foodName = name.trim();
    if (!foodName) return null;
    return {
      proteinG,
      carbsG,
      fatG,
      calories: caloriesFromMacros(proteinG, carbsG, fatG),
      eatenAt: defaultTime !== null ? time : undefined,
      foodName,
    };
  }, [protein, carbs, fat, time, defaultTime, name]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-3 sm:items-center">
      <div
        role="dialog"
        aria-labelledby="manual-title"
        className="w-full max-w-sm rounded-xl bg-surface p-5 shadow-[var(--shadow-border)]"
      >
        <div className="flex items-start justify-between gap-3">
          <input
            id="manual-title"
            value={name}
            autoFocus
            placeholder="Item name"
            onChange={(event) => setName(event.target.value)}
            className="min-w-0 flex-1 bg-transparent font-display text-2xl leading-tight font-medium tracking-tight text-ink placeholder:text-muted focus:outline-none"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close"
            onClick={onCancel}
          >
            <X className="size-5" />
          </Button>
        </div>
        <div className="mt-4 grid gap-3">
          <Field label="Carbs" value={carbs} onChange={setCarbs} />
          <Field label="Protein" value={protein} onChange={setProtein} />
          <Field label="Fat" value={fat} onChange={setFat} />
          {defaultTime !== null ? (
            <label className="block">
              <span className="text-xs font-medium text-muted">Time</span>
              <input
                type="time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
                className="mt-1 h-11 w-full rounded-md bg-bg px-3 text-base text-ink shadow-[var(--shadow-input)] focus:ring-2 focus:ring-primary/30 focus:outline-none"
              />
            </label>
          ) : null}
        </div>
        <p className="mt-3 font-display text-lg tabular-nums">
          {parsed ? parsed.calories : "—"}{" "}
          <span className="font-sans text-sm text-muted">cal</span>
        </p>
        <div className="mt-5 flex gap-2">
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="flex-1"
            disabled={!parsed}
            onClick={() => parsed && onSave(parsed)}
          >
            Log
          </Button>
        </div>
      </div>
    </div>
  );
}
