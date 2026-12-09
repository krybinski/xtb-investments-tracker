"use server";

import { createHash } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  confirmPendingImport,
  createPendingImport,
  rejectPendingImport,
} from "@/lib/import/service";
import type { ActionResult } from "@/lib/import/types";
import { XtbParseError } from "@/lib/xtb/errors";
import { parseXtbFile } from "@/lib/xtb/parse";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const importIdSchema = z.uuid();

export type UploadState = { error: string | null };

/**
 * Reads the file, saves the import with status `pending` and redirects to the preview.
 * Nothing reaches the operations tables until the user approves the import.
 */
export async function uploadImport(
  _previous: UploadState,
  formData: FormData,
): Promise<UploadState> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Wybierz plik .xlsx wyeksportowany z XTB." };
  }
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return { error: "Obsługiwane są wyłącznie pliki .xlsx." };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { error: "Plik jest za duży (limit to 10 MB)." };
  }

  let importId: string;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseXtbFile(buffer, file.name);
    importId = await createPendingImport(parsed, createHash("sha256").update(buffer).digest("hex"));
  } catch (error) {
    if (error instanceof XtbParseError) return { error: error.message };
    console.error("uploadImport failed", error);
    return { error: "Nie udało się przetworzyć pliku. Spróbuj ponownie." };
  }

  // redirect() throws, so it must be outside try/catch.
  redirect(`/import/${importId}`);
}

/** Approves the import and returns to the dashboard. Returns an error only if it failed. */
export async function confirmImport(importId: string): Promise<ActionResult> {
  if (!importIdSchema.safeParse(importId).success)
    return { error: "Nieprawidłowy identyfikator importu." };

  let imported: number;
  try {
    const result = await confirmPendingImport(importId);
    if (!result.ok) return { error: result.error };
    imported = result.inserted.cash + result.inserted.closed;
  } catch (error) {
    console.error("confirmImport failed", error);
    return { error: "Nie udało się zatwierdzić importu. Spróbuj ponownie." };
  }

  updateTag("portfolio");
  redirect(`/?imported=${imported}`);
}

/** Rejects the import without changing any data. */
export async function rejectImport(importId: string): Promise<ActionResult> {
  if (!importIdSchema.safeParse(importId).success)
    return { error: "Nieprawidłowy identyfikator importu." };

  try {
    const result = await rejectPendingImport(importId);
    if (!result.ok) return { error: result.error ?? "Nie udało się odrzucić importu." };
  } catch (error) {
    console.error("rejectImport failed", error);
    return { error: "Nie udało się odrzucić importu. Spróbuj ponownie." };
  }

  redirect("/import");
}
