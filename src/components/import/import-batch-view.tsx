import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageTitle } from "@/components/common/headings";
import { ImportActions } from "@/components/import/import-actions";
import {
  ImportAlerts,
  ImportMeta,
  ImportRecords,
  ImportStats,
  ImportStatusBadge,
  type ImportPreviewData,
} from "@/components/import/import-preview-view";
import { useFormat } from "@/i18n/hooks";
import { ImportStatus } from "@/lib/domain";
import { reviewImport } from "@/lib/import/review";

/** The preview of several files uploaded together, approved or rejected with one button. */
export function ImportBatchView({ items }: { items: ImportPreviewData[] }) {
  const t = useTranslations("import");
  const { formatInteger } = useFormat();

  const pending = items.filter((item) => item.imp.status === ImportStatus.Pending);
  const approvable = pending
    .filter((item) => !item.stagedBroken)
    .map((item) => ({ ...item, review: reviewImport(item.imp, item.latestExportedAt) }));
  const newRecords = approvable.reduce((total, item) => total + item.review.newRecords, 0);
  const changesNothing = approvable.every((item) => item.review.changesNothing);
  const attention = approvable.filter((item) => item.review.needsAttention);

  const confirmLabel =
    newRecords > 0
      ? t("batch.confirm", { count: formatInteger(newRecords) })
      : changesNothing
        ? t("preview.confirm.nothing")
        : t("preview.confirm.valuationOnly");

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <PageTitle>{t("preview.title")}</PageTitle>
        {pending.length > 0 && (
          <p className="text-sm text-muted-foreground">{t("batch.description")}</p>
        )}
      </div>

      {items.map((item) => (
        <section
          key={item.imp.id}
          aria-labelledby={`import-${item.imp.id}`}
          className="space-y-4 border-t pt-6"
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id={`import-${item.imp.id}`} className="text-lg font-semibold tracking-tight">
                {item.account.product}
              </h2>
              <ImportStatusBadge status={item.imp.status} />
            </div>
            <ImportMeta {...item} />
          </div>
          <ImportAlerts {...item} />
          <ImportStats imp={item.imp} />
          <details className="space-y-4">
            <summary className="cursor-pointer text-sm font-medium">{t("batch.details")}</summary>
            <ImportRecords {...item} />
          </details>
        </section>
      ))}

      {pending.length > 0 && (
        <ImportActions
          confirmIds={approvable.map((item) => item.imp.id)}
          rejectIds={pending.map((item) => item.imp.id)}
          confirmLabel={confirmLabel}
          confirmDisabled={changesNothing}
          note={
            attention.length > 0 && (
              <p className="mr-auto flex items-center gap-1.5 text-sm text-destructive max-sm:w-full">
                <TriangleAlertIcon className="size-4 shrink-0" aria-hidden />
                {t("batch.attention", {
                  accounts: attention.map((item) => item.account.product).join(", "),
                })}
              </p>
            )
          }
        />
      )}
    </div>
  );
}
