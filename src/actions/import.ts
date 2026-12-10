"use server";

import { createHash } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { MAX_IMPORT_FILES, MAX_UPLOAD_BYTES } from "@/lib/import/limits";
import { findRepeatedAccount } from "@/lib/import/review";
import {
  confirmPendingImports,
  createPendingImport,
  deletePendingOrNewestImport,
  rejectPendingImports,
} from "@/lib/import/service";
import type { ActionResult } from "@/lib/import/types";
import { type Msg, msg } from "@/lib/message";
import { PORTFOLIO_CACHE_TAG } from "@/lib/portfolio/cache-tag";
import { importBatchPath, importedPath, importPreviewPath, ROUTES } from "@/lib/routes";
import { XtbParseError } from "@/lib/xtb/errors";
import { parseXtbFile } from "@/lib/xtb/parse";
import type { ParsedXtbFile } from "@/lib/xtb/types";

const importIdsSchema = z.array(z.uuid()).min(1).max(MAX_IMPORT_FILES);

export type UploadState = {
  error: Msg | null;
  /** The file the error is about, when it is about one of them. */
  fileName?: string;
};

/**
 * Reads the files, saves each as an import with status `pending` and redirects to the preview.
 * Nothing reaches the operations tables until the user approves.
 */
export async function uploadImport(
  _previous: UploadState,
  formData: FormData,
): Promise<UploadState> {
  const files = formData.getAll("file").filter((f) => f instanceof File && f.size > 0) as File[];
  if (files.length === 0) return { error: msg("chooseFile") };
  if (files.length > MAX_IMPORT_FILES) {
    return { error: msg("tooManyFiles", { max: MAX_IMPORT_FILES }) };
  }
  const notXlsx = files.find((f) => !f.name.toLowerCase().endsWith(".xlsx"));
  if (notXlsx) return { error: msg("onlyXlsx"), fileName: notXlsx.name };
  if (files.reduce((total, f) => total + f.size, 0) > MAX_UPLOAD_BYTES) {
    return { error: msg("fileTooLarge") };
  }

  // Every file is read before anything is saved, so one bad file does not leave the others half done.
  const parsed: { file: ParsedXtbFile; sha256: string }[] = [];
  for (const file of files) {
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      parsed.push({
        file: await parseXtbFile(buffer, file.name),
        sha256: createHash("sha256").update(buffer).digest("hex"),
      });
    } catch (error) {
      if (error instanceof XtbParseError) return { error: error.msg, fileName: file.name };
      console.error("uploadImport failed", error);
      return { error: msg("processFailed"), fileName: file.name };
    }
  }

  const repeated = findRepeatedAccount(parsed.map((p) => p.file));
  if (repeated !== null) return { error: msg("sameAccount", { accountNo: repeated }) };

  const ids: string[] = [];
  try {
    for (const { file, sha256 } of parsed) ids.push(await createPendingImport(file, sha256));
  } catch (error) {
    console.error("uploadImport failed", error);
    return { error: msg("processFailed") };
  }

  // redirect() throws, so it must be outside try/catch.
  redirect(ids.length === 1 ? importPreviewPath(ids[0]) : importBatchPath(ids));
}

/** Approves the imports (all or none) and returns to the dashboard. Returns an error only if it failed. */
export async function confirmImports(importIds: string[]): Promise<ActionResult> {
  const ids = importIdsSchema.safeParse(importIds);
  if (!ids.success) return { error: msg("invalidImportId") };

  let imported: number;
  try {
    const result = await confirmPendingImports(ids.data);
    if (!result.ok) return { error: result.error };
    imported = result.inserted.cash + result.inserted.closed;
  } catch (error) {
    console.error("confirmImports failed", error);
    return { error: msg("confirmFailed") };
  }

  updateTag(PORTFOLIO_CACHE_TAG);
  redirect(importedPath(imported));
}

/** Rejects the imports without changing any data. */
export async function rejectImports(importIds: string[]): Promise<ActionResult> {
  const ids = importIdsSchema.safeParse(importIds);
  if (!ids.success) return { error: msg("invalidImportId") };

  try {
    const result = await rejectPendingImports(ids.data);
    if (!result.ok) return { error: result.error ?? msg("rejectFailed") };
  } catch (error) {
    console.error("rejectImports failed", error);
    return { error: msg("rejectFailedRetry") };
  }

  redirect(ROUTES.import);
}

/** Deletes an import and the data it added; see `deletePendingOrNewestImport` for what may be deleted. */
export async function deleteImport(importId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(importId).success) return { error: msg("invalidImportId") };

  try {
    const result = await deletePendingOrNewestImport(importId);
    if (!result.ok) return { error: result.error };
  } catch (error) {
    console.error("deleteImport failed", error);
    return { error: msg("deleteFailed") };
  }

  updateTag(PORTFOLIO_CACHE_TAG);
}
