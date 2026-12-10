"use client";

import {
  FileSpreadsheetIcon,
  Loader2Icon,
  TriangleAlertIcon,
  UploadIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useRef, useState, type DragEvent } from "react";
import { uploadImport } from "@/actions/import";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useMsg } from "@/i18n/hooks";
import { MAX_IMPORT_FILES, MAX_UPLOAD_BYTES } from "@/lib/import/limits";
import { msg, type Msg } from "@/lib/message";
import { cn } from "@/lib/utils";

function validate(files: readonly File[]): { error: Msg; fileName?: string } | null {
  for (const file of files) {
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      return { error: msg("onlyXlsx"), fileName: file.name };
    }
    if (file.size === 0) return { error: msg("fileEmpty"), fileName: file.name };
  }
  if (files.length > MAX_IMPORT_FILES) {
    return { error: msg("tooManyFiles", { max: MAX_IMPORT_FILES }) };
  }
  if (files.reduce((total, f) => total + f.size, 0) > MAX_UPLOAD_BYTES) {
    return { error: msg("fileTooLarge") };
  }
  return null;
}

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const sameFile = (a: File, b: File) =>
  a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

export function FileDropzone() {
  const t = useTranslations("import.dropzone");
  const translate = useMsg();
  const [state, formAction, pending] = useActionState(uploadImport, { error: null });
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [clientError, setClientError] = useState<ReturnType<typeof validate>>(null);
  const [dragging, setDragging] = useState(false);

  /** Files can be added in several goes, for example from different folders. */
  function add(list: FileList | null) {
    const picked = [...(list ?? [])].filter((next) => !files.some((f) => sameFile(f, next)));
    // The input is emptied, so a removed file can be picked again.
    if (inputRef.current) inputRef.current.value = "";
    if (picked.length === 0) return;
    const next = [...files, ...picked];
    const error = validate(next);
    setClientError(error);
    if (!error) setFiles(next);
  }

  function remove(file: File) {
    setClientError(null);
    setFiles((current) => current.filter((f) => f !== file));
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (!pending) add(event.dataTransfer.files);
  }

  const failure = clientError ?? (state.error ? { ...state, error: state.error } : null);

  return (
    <form
      // The input is emptied after every pick, so the files come from our own state.
      action={(formData) => {
        formData.delete("file");
        for (const file of files) formData.append("file", file);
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
          <UploadIcon className="size-8 text-muted-foreground" aria-hidden />
          <span className="space-y-1">
            <span className="block font-medium">{t("prompt")}</span>
            <span className="block text-sm text-muted-foreground">{t("hint")}</span>
          </span>
          <input
            ref={inputRef}
            id="xtb-file"
            name="file"
            type="file"
            multiple
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            disabled={pending}
            onChange={(event) => add(event.target.files)}
          />
        </label>
      </div>

      {files.length > 0 && (
        <ul aria-label={t("selected")} className="divide-y rounded-lg border text-sm">
          {files.map((file) => (
            <li
              key={`${file.name}:${file.size}:${file.lastModified}`}
              className="flex items-center gap-3 py-1.5 pr-1.5 pl-3"
            >
              <FileSpreadsheetIcon
                className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden
              />
              <span className="min-w-0 flex-1 break-all">{file.name}</span>
              <span className="text-muted-foreground tabular-nums">{formatSize(file.size)}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("remove", { name: file.name })}
                disabled={pending}
                onClick={() => remove(file)}
              >
                <XIcon aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div aria-live="polite">
        {failure ? (
          <Alert variant="destructive">
            <TriangleAlertIcon aria-hidden />
            <AlertTitle>{t("errorTitle")}</AlertTitle>
            <AlertDescription>
              {failure.fileName ? `${failure.fileName}: ` : ""}
              {translate(failure.error)}
            </AlertDescription>
          </Alert>
        ) : null}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={files.length === 0 || pending}>
          {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
          {pending ? t("analyzing") : t("analyze", { count: Math.max(1, files.length) })}
        </Button>
      </div>
    </form>
  );
}
