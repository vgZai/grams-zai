import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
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

export function caloriesFromMacros(proteinG: number, carbsG: number, fatG: number) {
  return Math.max(0, Math.round(proteinG * 4 + carbsG * 4 + fatG * 9));
}

export function ManualDialog({
  onCancel,
  onSave,
}: {
  onCancel: () => void;
  onSave: (macros: { proteinG: number; carbsG: number; fatG: number; calories: number }) => void;
}) {
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");

  const parsed = useMemo(() => {
    const proteinG = parseGrams(protein);
    const carbsG = parseGrams(carbs);
    const fatG = parseGrams(fat);
    if (proteinG === null || carbsG === null || fatG === null) return null;
    return {
      proteinG,
      carbsG,
      fatG,
      calories: caloriesFromMacros(proteinG, carbsG, fatG),
    };
  }, [protein, carbs, fat]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-3 sm:items-center">
      <div
        role="dialog"
        aria-labelledby="manual-title"
        className="w-full max-w-sm rounded-xl bg-surface p-5 shadow-[var(--shadow-border)]"
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="manual-title"
            className="font-display text-2xl leading-tight font-medium tracking-tight"
          >
            Manual entry
          </h2>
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
