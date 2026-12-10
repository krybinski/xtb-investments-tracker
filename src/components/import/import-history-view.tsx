import { useTranslations } from "next-intl";
import Link from "next/link";
import { DeleteImportButton } from "@/components/import/delete-import-button";
import { ImportStatusBadge } from "@/components/import/import-preview-view";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useFormat } from "@/i18n/hooks";
import { ImportStatus } from "@/lib/domain";
import type { HistoryItem } from "@/lib/import/history";
import { importPreviewPath } from "@/lib/routes";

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
          href={importPreviewPath(item.id)}
          className="block underline underline-offset-4 [overflow-wrap:anywhere]"
        >
          {item.fileName}
        </Link>
        <div className="text-xs text-muted-foreground">
          {t("range", { from: formatDate(item.dateFrom), to: formatDate(item.dateTo) })} ·{" "}
          {t("uploaded", { date: formatDateTime(item.createdAt) })}
          {item.status === ImportStatus.Confirmed && <> · {t("added", added)}</>}
        </div>
        {!item.deletable && (
          <div id={`blocked-${item.id}`} className="text-xs text-muted-foreground">
            {t("blocked")}
          </div>
        )}
      </div>
      <DeleteImportButton item={item} added={added} />
    </li>
  );
}
