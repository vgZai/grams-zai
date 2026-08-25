import { createFileRoute } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { toast, Toaster } from "sonner";
import { Composer, MAX_PHOTOS } from "@/components/composer";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DayHeader } from "@/components/header";
import { LogList } from "@/components/log-list";
import { ManualDialog } from "@/components/manual-dialog";
import { Button } from "@/components/ui/button";
import { downloadCsv, entriesToCsv } from "@/lib/csv";
import { dayKey, shiftDayKey } from "@/lib/dates";
import { estimateFood } from "@/lib/estimate";
import { compressPhoto, makeThumbnail } from "@/lib/photo";
import { newEntryId, sumDay, useLogStore } from "@/lib/store";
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
  } | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [targetDraft, setTargetDraft] = useState("");

  const proteinTarget = useLogStore((s) => s.proteinTarget);
  const addEntry = useLogStore((s) => s.addEntry);
  const updateEntry = useLogStore((s) => s.updateEntry);
  const removeEntry = useLogStore((s) => s.removeEntry);
  const setProteinTarget = useLogStore((s) => s.setProteinTarget);
  const entries = useLogStore((s) => s.entries);

  const dayEntries = useMemo(
    () =>
      entries
        .filter((entry) => entry.dayKey === selectedDay)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [entries, selectedDay],
  );
  const totals = sumDay(dayEntries);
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
    try {
      const result = await estimateFood({
        data: { text: note, imageDataUrls: photos },
      });
      if (result.ok) {
        setPending({ estimate: result.estimate, inputText: note, photos });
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
      });
    } catch {
      toast.error("Network error. You can still enter numbers yourself.");
      setPending({
        estimate: emptyEstimate(note, "", photos.length > 0, Boolean(note)),
        inputText: note,
        photos,
      });
    } finally {
      setBusy(false);
    }
  }

  async function onConfirm(estimate: Estimate, userEdited: boolean) {
    if (pending?.entryId) {
      updateEntry(pending.entryId, {
        ...estimate,
        userEdited: true,
      });
      setPending(null);
      toast.success("Entry updated");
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
    addEntry({
      ...estimate,
      id: newEntryId(),
      createdAt: new Date().toISOString(),
      dayKey: dayKey(),
      inputText: pending?.inputText ?? "",
      thumbnail,
      userEdited,
    });
    setPending(null);
    setText("");
    setPhotos([]);
    setSelectedDay(dayKey());
    toast.success("Saved to today’s log");
  }

  function onEdit(entry: LogEntry) {
    setPending({
      estimate: entry,
      inputText: entry.inputText,
      photos: entry.thumbnail ? [entry.thumbnail] : [],
      entryId: entry.id,
    });
  }

  function onManualSave(macros: {
    proteinG: number;
    carbsG: number;
    fatG: number;
    calories: number;
  }) {
    addEntry({
      foodName: "Manual entry",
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
      createdAt: new Date().toISOString(),
      dayKey: dayKey(),
      inputText: "",
      thumbnail: null,
      userEdited: true,
    });
    setManualOpen(false);
    setSelectedDay(dayKey());
    toast.success("Saved to today’s log");
  }

  function onExport() {
    if (entries.length === 0) {
      toast.error("Nothing to export yet.");
      return;
    }
    downloadCsv("protein-gram-log.csv", entriesToCsv(entries));
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-4 pt-3 pb-16">
      <Toaster
        position="top-center"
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
        onSetTarget={() => {
          setTargetDraft(proteinTarget ? String(proteinTarget) : "");
          setTargetOpen(true);
        }}
      />

      {isToday ? (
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
      ) : (
        <p className="mt-8 rounded-lg bg-surface px-4 py-3 text-sm text-muted shadow-[var(--shadow-border)]">
          Logging is for today only. Browse past days here, or jump back to add
          an entry.
        </p>
      )}

      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium tracking-wide text-muted uppercase">
            Log
          </h2>
          <Button type="button" variant="ghost" size="md" onClick={onExport}>
            <Download className="size-4" />
            Export CSV
          </Button>
        </div>
        <LogList
          entries={dayEntries}
          onEdit={onEdit}
          onDelete={removeEntry}
        />
      </section>

      {pending ? (
        <ConfirmDialog
          estimate={pending.estimate}
          photos={pending.photos}
          inputText={pending.inputText}
          mode={pending.entryId ? "edit" : "review"}
          onCancel={() => setPending(null)}
          onConfirm={onConfirm}
        />
      ) : null}

      {manualOpen ? (
        <ManualDialog
          onCancel={() => setManualOpen(false)}
          onSave={onManualSave}
        />
      ) : null}

      {targetOpen ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-3 sm:items-center">
          <div className="w-full max-w-sm rounded-xl bg-surface p-5 shadow-[var(--shadow-border)]">
            <h2 className="font-display text-xl font-medium">Daily target</h2>
            <input
              inputMode="numeric"
              value={targetDraft}
              onChange={(event) => setTargetDraft(event.target.value)}
              placeholder="e.g. 120"
              className="mt-4 h-12 w-full rounded-md bg-bg px-3 font-display text-2xl tabular-nums shadow-[var(--shadow-input)] focus:ring-2 focus:ring-primary/30 focus:outline-none"
            />
            <div className="mt-5 flex gap-2">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setProteinTarget(0);
                  setTargetOpen(false);
                }}
              >
                Clear
              </Button>
              <Button
                type="button"
                className="flex-1"
                onClick={() => {
                  const value = Number(targetDraft);
                  if (!Number.isFinite(value) || value < 0) {
                    toast.error("Enter a number of grams.");
                    return;
                  }
                  setProteinTarget(value);
                  setTargetOpen(false);
                }}
              >
                Save
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
