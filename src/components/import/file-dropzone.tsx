"use client";

import { FileSpreadsheetIcon, Loader2Icon, TriangleAlertIcon, UploadIcon } from "lucide-react";
import { useActionState, useRef, useState, type DragEvent } from "react";
import { uploadImport } from "@/actions/import";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MAX_BYTES = 10 * 1024 * 1024;

function validate(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".xlsx")) return "Obsługiwane są wyłącznie pliki .xlsx.";
  if (file.size === 0) return "Plik jest pusty.";
  if (file.size > MAX_BYTES) return "Plik jest za duży (limit to 10 MB).";
  return null;
}

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function FileDropzone() {
  const [state, formAction, pending] = useActionState(uploadImport, { error: null });
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  function select(next: File | undefined) {
    if (!next) return;
    const error = validate(next);
    setClientError(error);
    setFile(error ? null : next);
    if (error && inputRef.current) inputRef.current.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    select(event.dataTransfer.files[0]);
  }

  const error = clientError ?? state.error;

  return (
    <form
      // React czyści niekontrolowane pola po wykonaniu akcji, więc plik dodajemy z własnego stanu.
      action={(formData) => {
        if (file) formData.set("file", file);
        formAction(formData);
      }}
      className="space-y-4"
    >
      {/* Obsługa przeciągania jest na elemencie prezentacyjnym. Dostępną alternatywą jest sam input w środku. */}
      <div
        role="presentation"
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <label
          htmlFor="xtb-file"
          className={cn(
            "flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors",
            "hover:bg-muted/50 has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
            dragging && "border-primary bg-muted/50",
            pending && "pointer-events-none opacity-60",
          )}
        >
          {file ? (
            <FileSpreadsheetIcon
              className="size-8 text-emerald-600 dark:text-emerald-400"
              aria-hidden
            />
          ) : (
            <UploadIcon className="size-8 text-muted-foreground" aria-hidden />
          )}
          {file ? (
            <span className="space-y-1">
              <span className="block font-medium break-all">{file.name}</span>
              <span className="block text-sm text-muted-foreground">
                {formatSize(file.size)} · kliknij, aby wybrać inny plik
              </span>
            </span>
          ) : (
            <span className="space-y-1">
              <span className="block font-medium">
                Przeciągnij plik .xlsx tutaj lub kliknij, aby wybrać
              </span>
              <span className="block text-sm text-muted-foreground">
                Plik wyeksportowany z xStation, jeden plik na konto (maks. 10 MB)
              </span>
            </span>
          )}
          <input
            ref={inputRef}
            id="xtb-file"
            name="file"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            disabled={pending}
            onChange={(event) => select(event.target.files?.[0])}
          />
        </label>
      </div>

      <div aria-live="polite">
        {error ? (
          <Alert variant="destructive">
            <TriangleAlertIcon aria-hidden />
            <AlertTitle>Nie można wczytać pliku</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={!file || pending}>
          {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
          {pending ? "Analizuję plik…" : "Przeanalizuj plik"}
        </Button>
      </div>
    </form>
  );
}
