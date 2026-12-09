"use client";

import { useTranslations } from "next-intl";
import { Money } from "@/components/common/money";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useFormat } from "@/i18n/hooks";
import type { StagedImport } from "@/lib/import/staged";

// The preview shows all new records, but for very large files it limits the number of rows in the DOM.
const MAX_ROWS = 300;

function TableFrame({ total, children }: { total: number; children: React.ReactNode }) {
  const t = useTranslations("import.tables");
  const { formatInteger } = useFormat();
  return (
    <div className="space-y-2">
      {/* The scrollable area must be scrollable by keyboard, so it is focusable and has a name. */}
      <section
        aria-label={t("newRecords")}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- WCAG: a scrollable area must be focusable
        tabIndex={0}
        className="max-h-[28rem] overflow-y-auto rounded-lg border focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {children}
      </section>
      {total > MAX_ROWS ? (
        <p className="text-sm text-muted-foreground">
          {t("truncated", { shown: formatInteger(MAX_ROWS), total: formatInteger(total) })}
        </p>
      ) : null}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function CashOperationsTable({ rows }: { rows: StagedImport["cashOperations"] }) {
  const t = useTranslations("import.tables");
  const { formatDateTime, formatQuantity } = useFormat();
  if (rows.length === 0) return <Empty>{t("emptyCash")}</Empty>;
  const sorted = rows.toSorted((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  return (
    <TableFrame total={rows.length}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("date")}</TableHead>
            <TableHead>{t("type")}</TableHead>
            <TableHead>{t("instrument")}</TableHead>
            <TableHead className="text-right">{t("amount")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.slice(0, MAX_ROWS).map((row) => (
            <TableRow key={row.xtbId}>
              <TableCell className="whitespace-nowrap">{formatDateTime(row.occurredAt)}</TableCell>
              <TableCell>{row.rawType}</TableCell>
              <TableCell>
                {row.ticker ?? <span className="text-muted-foreground">—</span>}
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.amount} signed />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableFrame>
  );
}

export function ClosedPositionsTable({ rows }: { rows: StagedImport["closedPositions"] }) {
  const t = useTranslations("import.tables");
  const { formatDateTime, formatQuantity } = useFormat();
  if (rows.length === 0) return <Empty>{t("emptyClosed")}</Empty>;
  const sorted = rows.toSorted((a, b) => b.closedAt.getTime() - a.closedAt.getTime());
  return (
    <TableFrame total={rows.length}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("instrument")}</TableHead>
            <TableHead>{t("opened")}</TableHead>
            <TableHead>{t("closed")}</TableHead>
            <TableHead className="text-right">{t("volume")}</TableHead>
            <TableHead className="text-right">{t("purchase")}</TableHead>
            <TableHead className="text-right">{t("sale")}</TableHead>
            <TableHead className="text-right">{t("result")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.slice(0, MAX_ROWS).map((row) => (
            <TableRow key={row.dedupKey}>
              <TableCell>
                <span className="font-medium">{row.ticker}</span>
                <span className="block max-w-56 truncate text-xs text-muted-foreground">
                  {row.instrumentName}
                </span>
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatDateTime(row.openedAt)}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDateTime(row.closedAt)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatQuantity(row.volume)}
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.purchaseValue} />
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.saleValue} />
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.profitLoss} signed />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableFrame>
  );
}

export function OpenPositionsTable({ rows }: { rows: StagedImport["openPositions"] }) {
  const t = useTranslations("import.tables");
  const { formatDateTime, formatQuantity } = useFormat();
  if (rows.length === 0) return <Empty>{t("emptyOpen")}</Empty>;
  const sorted = rows.toSorted((a, b) => b.openedAt.getTime() - a.openedAt.getTime());
  return (
    <TableFrame total={rows.length}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("instrument")}</TableHead>
            <TableHead>{t("opened")}</TableHead>
            <TableHead className="text-right">{t("volume")}</TableHead>
            <TableHead className="text-right">{t("value")}</TableHead>
            <TableHead className="text-right">{t("result")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.slice(0, MAX_ROWS).map((row) => (
            <TableRow key={row.positionId}>
              <TableCell>
                <span className="font-medium">{row.ticker}</span>
                <span className="block max-w-56 truncate text-xs text-muted-foreground">
                  {row.instrumentName}
                </span>
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatDateTime(row.openedAt)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatQuantity(row.volume)}
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.value} />
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.netProfit} signed />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableFrame>
  );
}
