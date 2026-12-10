import {
  CircleCheckIcon,
  CircleMinusIcon,
  CircleXIcon,
  InfoIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { PageTitle } from "@/components/common/headings";
import { Money } from "@/components/common/money";
import { ImportActions } from "@/components/import/import-actions";
import {
  CashOperationsTable,
  ClosedPositionsTable,
  OpenPositionsTable,
} from "@/components/import/preview-tables";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFormat, useMsg } from "@/i18n/hooks";
import { ImportStatus } from "@/lib/domain";
import type { getImportWithAccount } from "@/lib/import/service";
import { reviewImport } from "@/lib/import/review";
import type { StagedImport } from "@/lib/import/staged";
import { msg } from "@/lib/message";
import { ROUTES } from "@/lib/routes";
import { XtbSheet, type ParseWarning } from "@/lib/xtb/types";

type ImportData = NonNullable<Awaited<ReturnType<typeof getImportWithAccount>>>;

export interface ImportPreviewData {
  imp: ImportData["import"];
  account: ImportData["account"];
  staged: StagedImport | null;
  stagedBroken: boolean;
  latestExportedAt: Date | null;
}

/** Translation keys for the sheet names (the names themselves contain spaces). */
const SHEET_KEY = {
  [XtbSheet.Closed]: "closed",
  [XtbSheet.Cash]: "cash",
  [XtbSheet.Open]: "open",
  [XtbSheet.File]: "file",
} as const satisfies Record<ParseWarning["sheet"], string>;

function StatCard({
  title,
  value,
  children,
}: {
  title: string;
  value: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-3xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">{children}</CardContent>
    </Card>
  );
}

export function ImportStatusBadge({ status }: { status: ImportStatus }) {
  const t = useTranslations("import.preview");
  return (
    <Badge variant={status === ImportStatus.Pending ? "default" : "secondary"}>
      {t(`status.${status}`)}
    </Badge>
  );
}

/** Account, file name, valuation moment and date range. */
export function ImportMeta({ imp, account }: Pick<ImportPreviewData, "imp" | "account">) {
  const t = useTranslations("import.preview");
  const { formatDate, formatDateTime } = useFormat();
  return (
    <p className="text-sm text-muted-foreground">
      {t.rich("meta", {
        product: account.product,
        accountNo: account.xtbAccountNo,
        fileName: imp.fileName,
        exportedAt: formatDateTime(imp.exportedAt),
        from: formatDate(imp.dateFrom),
        to: formatDate(imp.dateTo),
        strong: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
      })}
    </p>
  );
}

/** The decision already taken, or the warnings to read before taking it. */
export function ImportAlerts({
  imp,
  account,
  stagedBroken,
  latestExportedAt,
}: Omit<ImportPreviewData, "staged">) {
  const t = useTranslations("import.preview");
  const { formatDate, formatDateTime } = useFormat();
  const { summary } = imp;
  const pending = imp.status === ImportStatus.Pending;
  const { olderThanLatest, nothingNew, failedChecks } = reviewImport(imp, latestExportedAt);

  return (
    <>
      {!pending ? (
        <Alert>
          <InfoIcon aria-hidden />
          <AlertTitle>
            {imp.status === ImportStatus.Confirmed ? t("decided.confirmed") : t("decided.rejected")}
            {imp.decidedAt ? ` (${formatDateTime(imp.decidedAt)})` : ""}
          </AlertTitle>
          <AlertDescription>
            {imp.status === ImportStatus.Confirmed && summary.inserted
              ? t("decided.inserted", {
                  cash: summary.inserted.cash,
                  closed: summary.inserted.closed,
                  open: summary.inserted.open,
                })
              : t("decided.nothingAdded")}{" "}
            <Link
              href={imp.status === ImportStatus.Confirmed ? ROUTES.dashboard : ROUTES.import}
              className="font-medium underline underline-offset-4"
            >
              {imp.status === ImportStatus.Confirmed
                ? t("decided.toDashboard")
                : t("decided.uploadAgain")}
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}

      {pending ? (
        <div className="space-y-3">
          {summary.gap ? (
            <Alert variant="destructive">
              <TriangleAlertIcon aria-hidden />
              <AlertTitle>{t("gap.title")}</AlertTitle>
              <AlertDescription>
                {t("gap.description", {
                  previous: formatDateTime(new Date(summary.gap.previousDateTo)),
                  from: formatDateTime(imp.dateFrom),
                  exportFrom: formatDate(new Date(summary.gap.previousDateTo)),
                })}
              </AlertDescription>
            </Alert>
          ) : null}
          {failedChecks.length > 0 ? (
            <Alert variant="destructive">
              <CircleXIcon aria-hidden />
              <AlertTitle>{t("checksFailed.title")}</AlertTitle>
              <AlertDescription>{t("checksFailed.description")}</AlertDescription>
            </Alert>
          ) : null}
          {summary.productMismatch ? (
            <Alert variant="destructive">
              <TriangleAlertIcon aria-hidden />
              <AlertTitle>{t("productMismatch.title")}</AlertTitle>
              <AlertDescription>
                {t("productMismatch.description", {
                  accountNo: account.xtbAccountNo,
                  stored: summary.productMismatch.stored,
                  file: summary.productMismatch.file,
                })}
              </AlertDescription>
            </Alert>
          ) : null}
          {summary.duplicateOf ? (
            <Alert>
              <InfoIcon aria-hidden />
              <AlertTitle>{t("duplicate.title")}</AlertTitle>
              <AlertDescription>
                {summary.duplicateOf.decidedAt
                  ? t("duplicate.descriptionAt", {
                      date: formatDateTime(new Date(summary.duplicateOf.decidedAt)),
                    })
                  : t("duplicate.description")}
              </AlertDescription>
            </Alert>
          ) : null}
          {olderThanLatest ? (
            <Alert>
              <InfoIcon aria-hidden />
              <AlertTitle>{t("older.title")}</AlertTitle>
              <AlertDescription>
                {t("older.description", { date: formatDateTime(latestExportedAt!) })}
              </AlertDescription>
            </Alert>
          ) : null}
          {nothingNew && !summary.duplicateOf ? (
            <Alert>
              <InfoIcon aria-hidden />
              <AlertTitle>{t("nothingNew.title")}</AlertTitle>
              <AlertDescription>
                {olderThanLatest
                  ? t("nothingNew.description")
                  : t("nothingNew.descriptionValuation")}
              </AlertDescription>
            </Alert>
          ) : null}
          {stagedBroken ? (
            <Alert variant="destructive">
              <TriangleAlertIcon aria-hidden />
              <AlertTitle>{t("broken.title")}</AlertTitle>
              <AlertDescription>{t("broken.description")}</AlertDescription>
            </Alert>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export function ImportStats({ imp }: Pick<ImportPreviewData, "imp">) {
  const t = useTranslations("import.preview");
  const { formatInteger, formatPln } = useFormat();
  const { counts } = imp.summary;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <StatCard title={t("stats.cashTitle")} value={formatInteger(counts.cashNew)}>
        {t("stats.known", {
          total: formatInteger(counts.cashNew + counts.cashKnown),
          known: counts.cashKnown,
        })}
      </StatCard>
      <StatCard title={t("stats.closedTitle")} value={formatInteger(counts.closedNew)}>
        {t("stats.known", {
          total: formatInteger(counts.closedNew + counts.closedKnown),
          known: counts.closedKnown,
        })}
      </StatCard>
      <StatCard title={t("stats.openTitle")} value={formatInteger(counts.openPositions)}>
        {t.rich("stats.open", {
          value: formatPln(imp.openValue),
          profit: () => <Money value={imp.openProfit} signed />,
        })}
      </StatCard>
    </div>
  );
}

/** Integrity checks, parser warnings and the new records themselves. */
export function ImportRecords({
  imp,
  staged,
  latestExportedAt,
}: Pick<ImportPreviewData, "imp" | "staged" | "latestExportedAt">) {
  const t = useTranslations("import.preview");
  const translate = useMsg();
  const { formatInteger, formatPln } = useFormat();
  const { summary } = imp;
  const { olderThanLatest } = reviewImport(imp, latestExportedAt);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t("checks.title")}</CardTitle>
          <CardDescription>{t("checks.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {summary.checks.map((check) => (
              <li key={check.id} className="flex items-start gap-2">
                {check.expected === null ? (
                  <CircleMinusIcon
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                ) : check.ok ? (
                  <CircleCheckIcon
                    className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden
                  />
                ) : (
                  <CircleXIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                )}
                <span>
                  {translate(msg(`checks.${check.id}`))}
                  <span className="block text-muted-foreground">
                    {check.expected === null
                      ? t("checks.skipped")
                      : check.ok
                        ? t("checks.ok", { actual: formatPln(check.actual) })
                        : t("checks.mismatch", {
                            actual: formatPln(check.actual),
                            expected: formatPln(check.expected),
                          })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {summary.warnings.length > 0 ? (
        <details className="rounded-lg border p-4 text-sm">
          <summary className="cursor-pointer font-medium">
            {t("warnings", { count: formatInteger(summary.warnings.length) })}
          </summary>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
            {summary.warnings.map((w, i) => (
              <li key={i}>
                {t(`sheets.${SHEET_KEY[w.sheet]}`)}
                {w.row ? t("warningRow", { row: w.row }) : ""}:{" "}
                {w.legacyMessage ?? translate(msg(`warnings.${w.code}`, w.values))}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {staged ? (
        <Tabs defaultValue="cash">
          <TabsList className="h-auto w-full flex-col sm:w-fit sm:flex-row">
            <TabsTrigger value="cash">
              {t("tabs.cash", { count: formatInteger(staged.cashOperations.length) })}
            </TabsTrigger>
            <TabsTrigger value="closed">
              {t("tabs.closed", { count: formatInteger(staged.closedPositions.length) })}
            </TabsTrigger>
            <TabsTrigger value="open">
              {t("tabs.open", { count: formatInteger(staged.openPositions.length) })}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="cash">
            <CashOperationsTable rows={staged.cashOperations} />
          </TabsContent>
          <TabsContent value="closed">
            <ClosedPositionsTable rows={staged.closedPositions} />
          </TabsContent>
          <TabsContent value="open" className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {olderThanLatest ? t("openSnapshotOlder") : t("openSnapshot")}
            </p>
            <OpenPositionsTable rows={staged.openPositions} />
          </TabsContent>
        </Tabs>
      ) : null}
    </>
  );
}

export function ImportPreviewView(data: ImportPreviewData) {
  const t = useTranslations("import.preview");
  const { formatInteger } = useFormat();
  const { imp, stagedBroken, latestExportedAt } = data;
  const pending = imp.status === ImportStatus.Pending;
  const { newRecords, nothingNew, olderThanLatest, changesNothing } = reviewImport(
    imp,
    latestExportedAt,
  );

  const confirmLabel = nothingNew
    ? olderThanLatest
      ? t("confirm.nothing")
      : t("confirm.valuationOnly")
    : t("confirm.import", { count: formatInteger(newRecords) });

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <PageTitle>{t("title")}</PageTitle>
          <ImportStatusBadge status={imp.status} />
        </div>
        <ImportMeta {...data} />
      </div>

      <ImportAlerts {...data} />
      <ImportStats imp={imp} />
      <ImportRecords {...data} />

      {pending && !stagedBroken ? (
        <ImportActions
          confirmIds={[imp.id]}
          rejectIds={[imp.id]}
          confirmLabel={confirmLabel}
          confirmDisabled={changesNothing}
        />
      ) : null}
      {pending && stagedBroken ? (
        <div className="flex justify-end">
          <Link href={ROUTES.import} className={buttonVariants({ variant: "outline" })}>
            {t("backToImport")}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
