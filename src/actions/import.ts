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
import { type Msg, msg } from "@/lib/message";
import { XtbParseError } from "@/lib/xtb/errors";
import { parseXtbFile } from "@/lib/xtb/parse";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const importIdSchema = z.uuid();

export type UploadState = { error: Msg | null };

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
    return { error: msg("chooseFile") };
  }
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return { error: msg("onlyXlsx") };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { error: msg("fileTooLarge") };
  }

  let importId: string;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseXtbFile(buffer, file.name);
    importId = await createPendingImport(parsed, createHash("sha256").update(buffer).digest("hex"));
  } catch (error) {
    if (error instanceof XtbParseError) return { error: error.msg };
    console.error("uploadImport failed", error);
    return { error: msg("processFailed") };
  }

  // redirect() throws, so it must be outside try/catch.
  redirect(`/import/${importId}`);
}

/** Approves the import and returns to the dashboard. Returns an error only if it failed. */
export async function confirmImport(importId: string): Promise<ActionResult> {
  if (!importIdSchema.safeParse(importId).success) return { error: msg("invalidImportId") };

  let imported: number;
  try {
    const result = await confirmPendingImport(importId);
    if (!result.ok) return { error: result.error };
    imported = result.inserted.cash + result.inserted.closed;
  } catch (error) {
    console.error("confirmImport failed", error);
    return { error: msg("confirmFailed") };
  }

  updateTag("portfolio");
  redirect(`/?imported=${imported}`);
}

/** Rejects the import without changing any data. */
export async function rejectImport(importId: string): Promise<ActionResult> {
  if (!importIdSchema.safeParse(importId).success) return { error: msg("invalidImportId") };

  try {
    const result = await rejectPendingImport(importId);
    if (!result.ok) return { error: result.error ?? msg("rejectFailed") };
  } catch (error) {
    console.error("rejectImport failed", error);
    return { error: msg("rejectFailedRetry") };
  }

  redirect("/import");
}
