import { TriangleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { caloriesFromMacros } from "@/lib/macros";
import type { Estimate } from "@/lib/types";
import { cn } from "@/lib/utils";

function NumberField({
  label,
  value,
  onChange,
  step,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted">{label}</span>
      <input
        inputMode="decimal"
        step={step}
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

export function ConfirmDialog({
  estimate,
  photos,
  inputText,
  mode = "review",
  eatenAt = null,
  onCancel,
  onConfirm,
}: {
  estimate: Estimate;
  photos: string[];
  inputText: string;
  mode?: "review" | "edit";
  eatenAt?: string | null;
  onCancel: () => void;
  onConfirm: (next: Estimate, edited: boolean, eatenAt?: string) => void;
}) {
  const [protein, setProtein] = useState(String(estimate.proteinG));
  const [carbs, setCarbs] = useState(String(estimate.carbsG));
  const [fat, setFat] = useState(String(estimate.fatG));
  const [calories, setCalories] = useState(String(estimate.calories));
  const [name, setName] = useState(estimate.foodName);
  const [time, setTime] = useState(eatenAt ?? "");

  function updateMacro(field: "protein" | "carbs" | "fat", value: string) {
    const next = {
      protein: field === "protein" ? value : protein,
      carbs: field === "carbs" ? value : carbs,
      fat: field === "fat" ? value : fat,
    };
    if (field === "protein") setProtein(value);
    else if (field === "carbs") setCarbs(value);
    else setFat(value);
    const proteinG = Number(next.protein);
    const carbsG = Number(next.carbs);
    const fatG = Number(next.fat);
    if (
      Number.isFinite(proteinG) &&
      proteinG >= 0 &&
      Number.isFinite(carbsG) &&
      carbsG >= 0 &&
      Number.isFinite(fatG) &&
      fatG >= 0
    ) {
      setCalories(String(caloriesFromMacros(proteinG, carbsG, fatG)));
    }
  }

  useEffect(() => {
    setProtein(String(estimate.proteinG));
    setCarbs(String(estimate.carbsG));
    setFat(String(estimate.fatG));
    setCalories(String(estimate.calories));
    setName(estimate.foodName);
    setTime(eatenAt ?? "");
  }, [estimate, eatenAt]);

  const proteinN = Number(protein);
  const carbsN = Number(carbs);
  const fatN = Number(fat);
  const caloriesN = Number(calories);
  const valid =
    Number.isFinite(proteinN) &&
    proteinN >= 0 &&
    Number.isFinite(carbsN) &&
    carbsN >= 0 &&
    Number.isFinite(fatN) &&
    fatN >= 0 &&
    Number.isFinite(caloriesN) &&
    caloriesN >= 0 &&
    name.trim().length > 0 &&
    (eatenAt === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(time));

  const edited =
    Math.abs(proteinN - estimate.proteinG) > 0.05 ||
    Math.abs(carbsN - estimate.carbsG) > 0.05 ||
    Math.abs(fatN - estimate.fatG) > 0.05 ||
    Math.round(caloriesN) !== estimate.calories ||
    name.trim() !== estimate.foodName;

  const conflict = estimate.photoTextAgreement === "conflict";
  const caution = estimate.confidence === "low" || conflict;
  const notes = estimate.notes.trim();
  const hasNotes = notes.length > 0;
  const hasAssumptions = estimate.assumptions.length > 0;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-3 sm:items-center">
      <div
        role="dialog"
        aria-labelledby="review-title"
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-xl bg-surface p-5 shadow-[var(--shadow-border)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            {mode === "edit" ? (
              <p className="text-xs font-medium tracking-wide text-muted uppercase">
                Already in the log
              </p>
            ) : null}
            <h2
              id="review-title"
              className={cn(
                "font-display text-2xl leading-tight font-medium tracking-tight",
                mode === "edit" ? "mt-1" : "mt-0",
              )}
            >
              {mode === "edit" ? "Edit entry" : "Review estimate"}
            </h2>
          </div>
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

        {caution ? (
          <p className="mt-3 flex items-start gap-2 rounded-md bg-warn-bg px-3 py-2 text-sm text-warn">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            {conflict
              ? "Note and photo do not fully agree. Check the numbers before saving."
              : "Low confidence. Adjust the numbers if the estimate looks off."}
          </p>
        ) : null}

        {photos.length > 0 ? (
          <div
            className={
              photos.length > 1 ? "mt-3 grid grid-cols-2 gap-2" : "mt-3"
            }
          >
            {photos.map((src, index) => (
              <img
                key={src.slice(0, 48) + index}
                src={src}
                alt=""
                className="h-36 w-full rounded-md object-cover outline outline-1 -outline-offset-1 outline-ink/10"
              />
            ))}
          </div>
        ) : null}

        {inputText ? (
          <p className="mt-3 text-sm text-muted">
            Note: <span className="text-ink">{inputText}</span>
          </p>
        ) : null}

        <label className="mt-4 block text-xs font-medium text-muted">
          Food
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 h-11 w-full rounded-md bg-bg px-3 text-base text-ink shadow-[var(--shadow-input)] focus:ring-2 focus:ring-primary/30 focus:outline-none"
          />
        </label>
        <p className="mt-1 text-sm text-muted">{estimate.portion}</p>

        {eatenAt !== null ? (
          <label className="mt-4 block text-xs font-medium text-muted">
            Time
            <input
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="mt-1 h-11 w-full rounded-md bg-bg px-3 text-base text-ink shadow-[var(--shadow-input)] focus:ring-2 focus:ring-primary/30 focus:outline-none"
            />
          </label>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <NumberField
            label="Carbs"
            value={carbs}
            onChange={(value) => updateMacro("carbs", value)}
            step="0.1"
          />
          <NumberField
            label="Protein"
            value={protein}
            onChange={(value) => updateMacro("protein", value)}
            step="0.1"
          />
          <NumberField
            label="Fat"
            value={fat}
            onChange={(value) => updateMacro("fat", value)}
            step="0.1"
          />
          <NumberField
            label="Calories"
            value={calories}
            onChange={setCalories}
            step="1"
          />
        </div>

        <p className="mt-3 text-sm text-muted">
          Confidence:{" "}
          <span className="capitalize text-ink">{estimate.confidence}</span>
          {estimate.usdaEquivalent ? (
            <>
              {" · "}
              USDA:{" "}
              <span className="text-ink">{estimate.usdaEquivalent}</span>
            </>
          ) : null}
        </p>

        {hasNotes || hasAssumptions ? (
          <div className="mt-4">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">
              Notes and Assumptions
            </p>
            {hasNotes ? (
              <p className="mt-1 text-sm text-ink">{notes}</p>
            ) : null}
            {hasAssumptions ? (
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink">
                {estimate.assumptions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="mt-5 flex gap-2">
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            onClick={onCancel}
          >
            {mode === "edit" ? "Cancel" : "Discard"}
          </Button>
          <Button
            type="button"
            className="flex-1"
            disabled={!valid}
            onClick={() =>
              onConfirm(
                {
                  ...estimate,
                  foodName: name.trim(),
                  proteinG: Math.round(proteinN * 10) / 10,
                  carbsG: Math.round(carbsN * 10) / 10,
                  fatG: Math.round(fatN * 10) / 10,
                  calories: Math.round(caloriesN),
                },
                edited,
                eatenAt !== null ? time : undefined,
              )
            }
          >
            {mode === "edit" ? "Save" : "Log"}
          </Button>
        </div>
      </div>
    </div>
  );
}
