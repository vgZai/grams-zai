import { createFileRoute } from "@tanstack/react-router";
import { Download, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast, Toaster } from "sonner";
import { Composer, MAX_PHOTOS } from "@/components/composer";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DayHeader } from "@/components/header";
import { LogList } from "@/components/log-list";
import { ManualDialog } from "@/components/manual-dialog";
import { Button } from "@/components/ui/button";
import { buildBackup, downloadBackup, parseBackup } from "@/lib/backup";
import { downloadCsv, entriesToCsv } from "@/lib/csv";
import { atTimeOnDay, dayKey, defaultBackfillTime, formatClock, shiftDayKey } from "@/lib/dates";
import { estimateFood } from "@/lib/estimate";
import { compressPhoto, makeThumbnail } from "@/lib/photo";
import { newEntryId, populatedDailyCalories, sumDay, useLogStore } from "@/lib/store";
import type { Estimate, LogEntry } from "@/lib/types";

export const Route = createFileRoute("/")({ component: Home });

const emptyEstimate = (
  foodName: string,
  notes: string,
  hasPhoto: boolean,
  hasText: boolean,
): Estimate => ({
  foodName: foodName || "Unidentified food",
  portion: hasText ? "Enter portion in the name if you know it" : "Manual entry",
  proteinG: 0,
  carbsG: 0,
  fatG: 0,
  calories: 0,
  confidence: "low",
  assumptions: notes
    ? ["Analysis did not complete. Numbers were entered by you."]
    : ["Saved without an automated estimate."],
  usdaEquivalent: "",
  photoTextAgreement: hasPhoto
    ? hasText
      ? "partial"
      : "no_text"
    : "no_photo",
  notes,
  identifiedFrom: "manual",
});

function Home() {
  const [selectedDay, setSelectedDay] = useState(() => dayKey());
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{
    estimate: Estimate;
    inputText: string;
    photos: string[];
    entryId?: string;
    dayKey?: string;
    eatenAt?: string | null;
  } | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [targetDraft, setTargetDraft] = useState("");
  const restoreRef = useRef<HTMLInputElement>(null);

  const proteinTarget = useLogStore((s) => s.proteinTarget);
  const addEntry = useLogStore((s) => s.addEntry);
  const updateEntry = useLogStore((s) => s.updateEntry);
  const removeEntry = useLogStore((s) => s.removeEntry);
  const setProteinTarget = useLogStore((s) => s.setProteinTarget);
  const importBackup = useLogStore((s) => s.importBackup);
  const entries = useLogStore((s) => s.entries);

  const dayEntries = useMemo(
    () =>
      entries
        .filter((entry) => entry.dayKey === selectedDay)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [entries, selectedDay],
  );
  const totals = sumDay(dayEntries);
  const study = useMemo(() => populatedDailyCalories(entries), [entries]);
  const isToday = selectedDay === dayKey();

  async function onPickFiles(files: File[]) {
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      toast.error("Two photos max.");
      return;
    }
    const chosen = files.slice(0, room);
    try {
      const next = await Promise.all(chosen.map((file) => compressPhoto(file)));
      setPhotos((current) => [...current, ...next].slice(0, MAX_PHOTOS));
      if (files.length > room) toast.error("Two photos max.");
    } catch {
      toast.error("Could not read that photo. Try another image.");
    }
  }

  async function onSubmit() {
    if (busy) return;
    const note = text.trim();
    if (!note && photos.length === 0) {
      toast.error("Type a food or add a photo.");
      return;
    }
    setBusy(true);
    const logDay = selectedDay;
    const eatenAt = isToday ? null : defaultBackfillTime(selectedDay, dayEntries);
    try {
      const result = await estimateFood({
        data: { text: note, imageDataUrls: photos },
      });
      if (result.ok) {
        setPending({
          estimate: result.estimate,
          inputText: note,
          photos,
          dayKey: logDay,
          eatenAt,
        });
        return;
      }
      toast.message(result.error);
      setPending({
        estimate: emptyEstimate(
          note,
          result.error,
          photos.length > 0,
          Boolean(note),
        ),
        inputText: note,
        photos,
        dayKey: logDay,
        eatenAt,
      });
    } catch {
      toast.error("Network error. You can still enter numbers yourself.");
      setPending({
        estimate: emptyEstimate(note, "", photos.length > 0, Boolean(note)),
        inputText: note,
        photos,
        dayKey: logDay,
        eatenAt,
      });
    } finally {
      setBusy(false);
    }
  }

  async function onConfirm(
    estimate: Estimate,
    userEdited: boolean,
    eatenAt?: string,
  ) {
    if (pending?.entryId) {
      const when =
        pending.eatenAt != null && eatenAt && pending.dayKey
          ? atTimeOnDay(pending.dayKey, eatenAt)
          : undefined;
      updateEntry(pending.entryId, {
        ...estimate,
        userEdited: true,
        ...(when ? { createdAt: when } : {}),
      });
      setPending(null);
      return;
    }
    let thumbnail: string | null = null;
    const first = pending?.photos[0];
    if (first) {
      try {
        thumbnail = await makeThumbnail(first);
      } catch {
        thumbnail = first;
      }
    }
    const logDay = pending?.dayKey ?? dayKey();
    const backfilled = logDay !== dayKey();
    addEntry({
      ...estimate,
      id: newEntryId(),
      createdAt:
        backfilled && eatenAt
          ? atTimeOnDay(logDay, eatenAt)
          : new Date().toISOString(),
      dayKey: logDay,
      inputText: pending?.inputText ?? "",
      thumbnail,
      userEdited,
      backfilled,
    });
    setPending(null);
    setText("");
    setPhotos([]);
  }

  function onEdit(entry: LogEntry) {
    setPending({
      estimate: entry,
      inputText: entry.inputText,
      photos: entry.thumbnail ? [entry.thumbnail] : [],
      entryId: entry.id,
      dayKey: entry.dayKey,
      eatenAt: entry.dayKey === dayKey() ? null : formatClock(entry.createdAt),
    });
  }

  function onManualSave(macros: {
    proteinG: number;
    carbsG: number;
    fatG: number;
    calories: number;
    eatenAt?: string;
    foodName: string;
  }) {
    const backfilled = !isToday;
    addEntry({
      foodName: macros.foodName,
      portion: "Manual",
      proteinG: macros.proteinG,
      carbsG: macros.carbsG,
      fatG: macros.fatG,
      calories: macros.calories,
      confidence: "high",
      assumptions: ["Calories from 4 / 4 / 9."],
      usdaEquivalent: "",
      photoTextAgreement: "no_photo",
      notes: "",
      identifiedFrom: "manual",
      id: newEntryId(),
      createdAt:
        backfilled && macros.eatenAt
          ? atTimeOnDay(selectedDay, macros.eatenAt)
          : new Date().toISOString(),
      dayKey: backfilled ? selectedDay : dayKey(),
      inputText: "",
      thumbnail: null,
      userEdited: true,
      backfilled,
    });
    setManualOpen(false);
  }

  function onExport() {
    if (entries.length === 0) {
      toast.error("Nothing to export yet.");
      return;
    }
    downloadCsv("protein-gram-log.csv", entriesToCsv(entries));
  }

  function onBackup() {
    if (entries.length === 0 && proteinTarget <= 0) {
      toast.error("Nothing to back up yet.");
      return;
    }
    downloadBackup(buildBackup(entries, proteinTarget));
    toast.success("Backup saved. Send that file to the new phone.");
  }

  async function onRestoreFile(file: File | undefined) {
    if (!file) return;
    try {
      const parsed = parseBackup(JSON.parse(await file.text()));
      if (!parsed) {
        toast.error("That file isn’t a Gram backup.");
        return;
      }
      const { added, updated, targetChanged } = importBackup(parsed);
      const parts = [
        added > 0 ? `Added ${added}` : "",
        updated > 0 ? `updated ${updated}` : "",
        targetChanged ? "protein target restored" : "",
      ].filter(Boolean);
      toast.success(parts.length > 0 ? `${parts.join(", ")}.` : "Already up to date.");
    } catch {
      toast.error("Could not read that backup.");
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-4 pt-3 pb-16">
      <Toaster
        position="top-center"
        offset={72}
        mobileOffset={72}
        toastOptions={{
          className: "font-sans! bg-surface! text-ink! border-border!",
        }}
      />
      <DayHeader
        dayKey={selectedDay}
        totals={totals}
        target={proteinTarget}
        onPrev={() => setSelectedDay(shiftDayKey(selectedDay, -1))}
        onNext={() => {
          if (!isToday) setSelectedDay(shiftDayKey(selectedDay, 1));
        }}
        onToday={() => setSelectedDay(dayKey())}
        onSetTarget={() => {
          setTargetDraft(proteinTarget ? String(proteinTarget) : "");
          setTargetOpen(true);
        }}
      />

      <div className="mt-6">
        <Composer
          text={text}
          onText={setText}
          photos={photos}
          onPickFiles={onPickFiles}
          onRemovePhoto={(index) =>
            setPhotos((current) => current.filter((_, i) => i !== index))
          }
          busy={busy}
          onSubmit={onSubmit}
          onManual={() => setManualOpen(true)}
        />
      </div>

      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium tracking-wide text-muted uppercase">
            Log
          </h2>
          <div className="flex flex-wrap items-center justify-end gap-1">
            <Button type="button" variant="ghost" size="md" onClick={onBackup}>
              <Download className="size-4" />
              Backup
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={() => restoreRef.current?.click()}
            >
              <Upload className="size-4" />
              Restore
            </Button>
            <Button type="button" variant="ghost" size="md" onClick={onExport}>
              Export CSV
            </Button>
            <input
              ref={restoreRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void onRestoreFile(file);
              }}
            />
          </div>
        </div>
        <LogList
          entries={dayEntries}
          onEdit={onEdit}
          onDelete={removeEntry}
        />
        {study.days > 0 ? (
          <p className="mt-6 text-sm text-muted">
            {study.days} {study.days === 1 ? "day" : "days"} logged ·{" "}
            <span className="tabular-nums text-ink">{study.calories}</span> cal
            / day
            {study.days > 1 ? ", today and the lowest day left out" : ", today left out"}
          </p>
        ) : null}
      </section>

      {pending ? (
        <ConfirmDialog
          estimate={pending.estimate}
          photos={pending.photos}
          inputText={pending.inputText}
          mode={pending.entryId ? "edit" : "review"}
          eatenAt={pending.eatenAt}
          onCancel={() => setPending(null)}
          onConfirm={onConfirm}
        />
      ) : null}

      {manualOpen ? (
        <ManualDialog
          defaultTime={isToday ? null : defaultBackfillTime(selectedDay, dayEntries)}
          onCancel={() => setManualOpen(false)}
          onSave={onManualSave}
        />
      ) : null}

      {targetOpen ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-3 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="target-title"
            className="w-full max-w-sm rounded-xl bg-surface p-5 shadow-[var(--shadow-border)]"
          >
            <h2 id="target-title" className="font-display text-xl font-medium">
              Daily target
            </h2>
            <input
              inputMode="numeric"
              value={targetDraft}
              autoFocus
              onChange={(event) => setTargetDraft(event.target.value)}
              placeholder="e.g. 120"
              className="mt-4 h-12 w-full rounded-md bg-bg px-3 font-display text-2xl tabular-nums shadow-[var(--shadow-input)] focus:ring-2 focus:ring-primary/30 focus:outline-none"
            />
            <div className="mt-5 flex gap-2">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => setTargetOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="flex-1"
                disabled={
                  targetDraft.trim() === "" ||
                  !Number.isFinite(Number(targetDraft)) ||
                  Number(targetDraft) <= 0
                }
                onClick={() => {
                  const value = Number(targetDraft);
                  if (!Number.isFinite(value) || value <= 0) return;
                  setProteinTarget(value);
                  setTargetOpen(false);
                }}
              >
                Save
              </Button>
            </div>
            {proteinTarget > 0 ? (
              <button
                type="button"
                className="mt-3 w-full text-sm text-muted"
                onClick={() => {
                  setProteinTarget(0);
                  setTargetOpen(false);
                }}
              >
                Clear target
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </main>
  );
}
