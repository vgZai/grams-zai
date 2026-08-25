import { Camera, ImagePlus, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const MAX_PHOTOS = 2;

function PhotoPicker({
  label,
  disabled,
  capture,
  multiple,
  onPick,
  children,
}: {
  label: string;
  disabled: boolean;
  capture?: boolean;
  multiple?: boolean;
  onPick: (files: File[]) => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        buttonVariants({ variant: "secondary" }),
        "relative size-12 shrink-0 overflow-hidden rounded-md",
        disabled && "pointer-events-none opacity-40",
      )}
    >
      <span className="sr-only">{label}</span>
      <span className="pointer-events-none">{children}</span>
      <input
        type="file"
        accept="image/*"
        capture={capture ? "environment" : undefined}
        multiple={multiple}
        disabled={disabled}
        className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length) onPick(files);
        }}
      />
    </label>
  );
}

export function Composer({
  text,
  onText,
  photos,
  onPickFiles,
  onRemovePhoto,
  busy,
  onSubmit,
  onManual,
}: {
  text: string;
  onText: (value: string) => void;
  photos: string[];
  onPickFiles: (files: File[]) => void;
  onRemovePhoto: (index: number) => void;
  busy: boolean;
  onSubmit: () => void;
  onManual: () => void;
}) {
  const atLimit = photos.length >= MAX_PHOTOS;
  const pickDisabled = busy || atLimit;

  return (
    <section className="rounded-xl bg-surface p-3 shadow-[var(--shadow-border)]">
      <label htmlFor="food-note" className="sr-only">
        What did you eat
      </label>
      <textarea
        id="food-note"
        value={text}
        onChange={(event) => onText(event.target.value)}
        placeholder="Enter food description and/or photos (2 max)."
        rows={5}
        disabled={busy}
        className={cn(
          "w-full resize-none bg-transparent text-ink placeholder:text-subtle",
          "focus:outline-none min-h-32 px-3 pt-3 text-lg leading-snug",
        )}
      />
      {photos.length > 0 ? (
        <div
          className={cn(
            "mt-2 grid gap-2",
            photos.length > 1 ? "grid-cols-2" : "grid-cols-1",
          )}
        >
          {photos.map((src, index) => (
            <div
              key={src.slice(0, 48) + index}
              className="relative overflow-hidden rounded-md"
            >
              <img
                src={src}
                alt={`Food evidence ${index + 1}`}
                className="h-36 w-full object-cover outline outline-1 -outline-offset-1 outline-ink/10"
              />
              <button
                type="button"
                onClick={() => onRemovePhoto(index)}
                disabled={busy}
                aria-label={`Remove photo ${index + 1}`}
                className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-md bg-ink/80 text-primary-fg"
              >
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <div className="mt-3 flex h-12 items-stretch gap-2">
        <PhotoPicker
          label="Take photo"
          disabled={pickDisabled}
          capture
          onPick={onPickFiles}
        >
          <Camera className="size-5" />
        </PhotoPicker>
        <PhotoPicker
          label="Upload photo"
          disabled={pickDisabled}
          multiple
          onPick={onPickFiles}
        >
          <ImagePlus className="size-5" />
        </PhotoPicker>
        <Button
          type="button"
          size="lg"
          className="min-w-0 flex-1"
          disabled={busy || (!text.trim() && photos.length === 0)}
          onClick={onSubmit}
        >
          {busy ? "Estimating…" : "Analyze"}
        </Button>
        <Button
          type="button"
          variant="accent"
          size="lg"
          disabled={busy}
          onClick={onManual}
          className="h-12 w-[4.4rem] shrink-0 flex-col gap-0 px-1 text-[11px] leading-tight font-medium"
        >
          <span>Manual</span>
          <span>Entry</span>
        </Button>
      </div>
    </section>
  );
}
