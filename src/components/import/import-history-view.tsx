"use client";

import { Loader2Icon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ImportStatusBadge } from "@/components/import/import-preview-view";
import { useFormat, useMsg } from "@/i18n/hooks";
import type { HistoryItem } from "@/lib/import/history";

export function ImportHistoryView({ items }: { items: HistoryItem[] }) {
  const t = useTranslations("import.history");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {items.map((item) => (
            <HistoryRow key={item.id} item={item} />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function HistoryRow({ item }: { item: HistoryItem }) {
  const t = useTranslations("import.history");
  const { formatDate, formatDateTime, formatInteger } = useFormat();
  const added = {
    cash: formatInteger(item.added.cash),
    closed: formatInteger(item.added.closed),
  };

  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{item.product}</span>
          <span className="text-muted-foreground">({item.accountNo})</span>
          <ImportStatusBadge status={item.status} />
        </div>
        <Link
          href={`/import/${item.id}`}
          className="block underline underline-offset-4 [overflow-wrap:anywhere]"
        >
          {item.fileName}
        </Link>
        <div className="text-xs text-muted-foreground">
          {t("range", { from: formatDate(item.dateFrom), to: formatDate(item.dateTo) })} ·{" "}
          {t("uploaded", { date: formatDateTime(item.createdAt) })}
          {item.status === "confirmed" && <> · {t("added", added)}</>}
        </div>
        {!item.deletable && (
          <div id={`blocked-${item.id}`} className="text-xs text-muted-foreground">
            {t("blocked")}
          </div>
        )}
      </div>
      <DeleteButton item={item} added={added} />
    </li>
  );
}

function DeleteButton({
  item,
  added,
}: {
  item: HistoryItem;
  added: { cash: string; closed: string };
}) {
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
            {item.status === "confirmed"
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
