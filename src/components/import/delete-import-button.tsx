"use client";

import { Loader2Icon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteImport } from "@/actions/import";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useFormat, useMsg } from "@/i18n/hooks";
import { ImportStatus } from "@/lib/domain";
import type { HistoryItem } from "@/lib/import/history";

interface DeleteImportButtonProps {
  item: HistoryItem;
  /** The numbers of added records, already formatted. */
  added: { cash: string; closed: string };
}

/** Deletes an uploaded file, after a confirmation that says what goes with it. */
export function DeleteImportButton({ item, added }: DeleteImportButtonProps) {
  const t = useTranslations("import.history");
  const translate = useMsg();
  const { formatDateTime } = useFormat();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      const result = await deleteImport(item.id);
      if (result?.error) toast.error(translate(result.error));
      else toast.success(t("deleted"));
      setOpen(false);
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="pointer-coarse:size-11"
            aria-label={t("delete", { file: item.fileName })}
            aria-describedby={item.deletable ? undefined : `blocked-${item.id}`}
            disabled={!item.deletable}
          />
        }
      >
        <Trash2Icon aria-hidden />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("dialogTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {item.status === ImportStatus.Confirmed
              ? t("dialogConfirmed", {
                  ...added,
                  file: item.fileName,
                  date: formatDateTime(item.exportedAt),
                })
              : t("dialogPending")}
            {item.pendingOfAccount > 0 && ` ${t("dialogPendingRejected")}`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("cancel")}</AlertDialogCancel>
          <Button variant="destructive" disabled={pending} onClick={run}>
            {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
            {t("confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
