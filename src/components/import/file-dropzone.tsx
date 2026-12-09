"use client";

import { FileSpreadsheetIcon, Loader2Icon, TriangleAlertIcon, UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useRef, useState, type DragEvent } from "react";
import { uploadImport } from "@/actions/import";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useMsg } from "@/i18n/hooks";
import { msg, type Msg } from "@/lib/message";
import { cn } from "@/lib/utils";

const MAX_BYTES = 10 * 1024 * 1024;

function validate(file: File): Msg | null {
  if (!file.name.toLowerCase().endsWith(".xlsx")) return msg("onlyXlsx");
  if (file.size === 0) return msg("fileEmpty");
  if (file.size > MAX_BYTES) return msg("fileTooLarge");
  return null;
}

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function FileDropzone() {
  const t = useTranslations("import.dropzone");
  const translate = useMsg();
  const [state, formAction, pending] = useActionState(uploadImport, { error: null });
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [clientError, setClientError] = useState<Msg | null>(null);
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

  const errorMessage = clientError ?? state.error;
  const error = errorMessage ? translate(errorMessage) : null;

  return (
    <form
      // React clears uncontrolled fields after the action runs, so we add the file from our own state.
      action={(formData) => {
        if (file) formData.set("file", file);
        formAction(formData);
      }}
      className="space-y-4"
    >
      {/* Drag handling sits on a presentational element. The accessible alternative is the input inside. */}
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
                {t("changeFile", { size: formatSize(file.size) })}
              </span>
            </span>
          ) : (
            <span className="space-y-1">
              <span className="block font-medium">{t("prompt")}</span>
              <span className="block text-sm text-muted-foreground">{t("hint")}</span>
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
            <AlertTitle>{t("errorTitle")}</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={!file || pending}>
          {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
          {pending ? t("analyzing") : t("analyze")}
        </Button>
      </div>
    </form>
  );
}
