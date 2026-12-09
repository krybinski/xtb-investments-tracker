"use client";

import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import { InfoHint } from "@/components/common/info-hint";
import { InstrumentIcon } from "@/components/common/instrument-icon";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useFormat } from "@/i18n/hooks";
import type { SortDirection, SortKey } from "@/lib/portfolio/query";
import type { InvestmentCycle } from "@/lib/portfolio/types";
import { cn } from "@/lib/utils";
import { CycleDialog } from "./cycle-dialog";
import { StatusBadge } from "./status-badge";

type InvestmentsTableProps = {
  rows: InvestmentCycle[];
  /** In the all-accounts view each row gets a badge with the account name. */
  showAccount: boolean;
  isPending: boolean;
  /** `null` means the default order. */
  sort: SortKey | null;
  sortDir: SortDirection;
  onSort: (sort: SortKey | null, dir: SortDirection) => void;
};

/** Successive clicks on a header: ascending, descending, back to the default order. */
function nextSort(
  key: SortKey,
  sort: SortKey | null,
  dir: SortDirection,
): [SortKey | null, SortDirection] {
  if (sort !== key) return [key, "asc"];
  return dir === "asc" ? [key, "desc"] : [null, "asc"];
}

export function InvestmentsTable({
  rows,
  showAccount,
  isPending,
  sort,
  sortDir,
  onSort,
}: InvestmentsTableProps) {
  // We keep the whole cycle (not just the id) so the modal content does not vanish during the closing animation.
  const t = useTranslations("table");
  const [selected, setSelected] = useState<InvestmentCycle | null>(null);
  const [open, setOpen] = useState(false);

  const header = (
    key: SortKey,
    label: React.ReactNode,
    right = false,
    hint?: React.ReactNode,
    secondary = false,
  ) => (
    <SortableHead
      sortKey={key}
      active={sort === key ? sortDir : null}
      right={right}
      hint={hint}
      secondary={secondary}
      onSort={() => onSort(...nextSort(key, sort, sortDir))}
    >
      {label}
    </SortableHead>
  );

  const show = (cycle: InvestmentCycle) => {
    setSelected(cycle);
    setOpen(true);
  };

  return (
    <>
      <div
        className={cn("rounded-lg border transition-opacity", isPending && "opacity-50")}
        aria-busy={isPending}
      >
        <Table>
          <TableCaption className="sr-only">{t("caption")}</TableCaption>
          <TableHeader>
            <TableRow>
              {header("instrument", t("instrument"))}
              {header("status", t("status"), false, undefined, true)}
              {header(
                "count",
                <abbr title={t("countTitle")} className="no-underline">
                  {t("countShort")}
                </abbr>,
                true,
                undefined,
                true,
              )}
              {header("period", t("period"), false, undefined, true)}
              {header(
                "invested",
                t("invested"),
                true,
                <InfoHint label={t("investedHintLabel")}>
                  <span>{t("investedHint")}</span>
                </InfoHint>,
                true,
              )}
              {header("value", t("value"), true)}
              {header("dividends", t("dividends"), true, undefined, true)}
              {header(
                "profit",
                t("profit"),
                true,
                <InfoHint label={t("profitHintLabel")}>
                  <span>{t("profitHint")}</span>
                </InfoHint>,
              )}
              {header("profitPercent", "%", true)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((cycle) => (
              <CycleRow key={cycle.id} cycle={cycle} showAccount={showAccount} onOpen={show} />
            ))}
          </TableBody>
        </Table>
      </div>
      <CycleDialog cycle={selected} open={open} onOpenChange={setOpen} />
    </>
  );
}

function SortableHead({
  sortKey,
  active,
  right,
  hint,
  secondary,
  onSort,
  children,
}: {
  sortKey: SortKey;
  active: SortDirection | null;
  right: boolean;
  hint?: React.ReactNode;
  /** Hidden on phones, where the table keeps only the most important columns. */
  secondary: boolean;
  onSort: () => void;
  children: React.ReactNode;
}) {
  const Icon = active === "asc" ? ArrowUpIcon : active === "desc" ? ArrowDownIcon : ArrowUpDownIcon;
  return (
    <TableHead
      className={cn(right && "text-right", secondary && "max-md:hidden")}
      aria-sort={active === "asc" ? "ascending" : active === "desc" ? "descending" : undefined}
      data-sort-key={sortKey}
    >
      <span className={cn("inline-flex items-center gap-1", right && "justify-end")}>
        <button
          type="button"
          onClick={onSort}
          className="inline-flex cursor-pointer items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {children}
          <Icon
            className={cn("size-3.5", active ? "text-foreground" : "text-muted-foreground/50")}
            aria-hidden
          />
        </button>
        {hint}
      </span>
    </TableHead>
  );
}

function CycleRow({
  cycle,
  showAccount,
  onOpen,
}: {
  cycle: InvestmentCycle;
  showAccount: boolean;
  onOpen: (cycle: InvestmentCycle) => void;
}) {
  const t = useTranslations("table");
  const { formatInteger, formatMonth } = useFormat();
  const { metrics } = cycle;
  const count = metrics.transactionCount;

  return (
    // The button in the first column opens by keyboard; clicking anywhere on the row is a convenience for the mouse.
    <TableRow className="cursor-pointer" onClick={() => onOpen(cycle)}>
      <TableCell className="max-w-44 sm:max-w-64">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(cycle);
          }}
          className="flex w-full min-w-0 items-center gap-3 rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={
            cycle.cycleCount > 1
              ? t("showTransactionsCycle", { ticker: cycle.ticker, cycle: cycle.cycleIndex })
              : t("showTransactions", { ticker: cycle.ticker })
          }
        >
          <InstrumentIcon ticker={cycle.ticker} category={cycle.category} />
          <span className="flex min-w-0 flex-col">
            <span className="flex items-center gap-1.5 font-medium">
              {cycle.ticker}
              {cycle.cycleCount > 1 && (
                <span className="text-xs font-normal text-muted-foreground">
                  {t("cycle", { n: cycle.cycleIndex })}
                </span>
              )}
              {showAccount && (
                <Badge variant="outline" className="font-normal">
                  {cycle.accountProduct}
                </Badge>
              )}
            </span>
            <span className="truncate text-xs text-muted-foreground">{cycle.instrumentName}</span>
            {/* The status and period columns are hidden on phones, so they move under the name. */}
            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground md:hidden">
              <StatusBadge status={cycle.status} />
              <span className="whitespace-nowrap">
                {formatMonth(cycle.openedAt)} –{" "}
                {cycle.closedAt ? formatMonth(cycle.closedAt) : t("now")}
              </span>
            </span>
          </span>
        </button>
      </TableCell>
      <TableCell className="max-md:hidden">
        <StatusBadge status={cycle.status} />
      </TableCell>
      <TableCell className="text-right max-md:hidden">
        <Tooltip>
          <TooltipTrigger render={<Badge variant="secondary" className="tabular-nums" />}>
            <span className="sr-only">{t("transactionCount")} </span>×{formatInteger(count)}
          </TooltipTrigger>
          <TooltipContent>{t("summed", { count })}</TooltipContent>
        </Tooltip>
      </TableCell>
      <TableCell className="whitespace-nowrap max-md:hidden">
        {formatMonth(cycle.openedAt)} – {cycle.closedAt ? formatMonth(cycle.closedAt) : t("now")}
      </TableCell>
      <TableCell className="text-right max-md:hidden">
        <Money value={metrics.invested} />
      </TableCell>
      <TableCell className="text-right">
        <Money value={metrics.value} />
      </TableCell>
      <TableCell className="text-right max-md:hidden">
        <Money value={metrics.dividends} />
      </TableCell>
      <TableCell className="text-right font-medium">
        <Money value={metrics.profit} signed />
      </TableCell>
      <TableCell className="text-right">
        <Percent value={metrics.profitPercent} />
      </TableCell>
    </TableRow>
  );
}
