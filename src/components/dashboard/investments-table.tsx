"use client";

import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
import { cyclePath } from "@/lib/portfolio/cycle-route";
import type { SortDirection, SortKey } from "@/lib/portfolio/query";
import type { InvestmentCycle } from "@/lib/portfolio/types";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";

/**
 * Below this breakpoint a column is hidden, so the table fits without sideways scrolling. Status and period then
 * show under the instrument's name, and on phones the percent and value show under the profit.
 */
const HIDDEN_BELOW = { md: "max-md:hidden", lg: "max-lg:hidden", xl: "max-xl:hidden" };
type From = keyof typeof HIDDEN_BELOW;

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
  const t = useTranslations("table");

  const header = (
    key: SortKey,
    label: React.ReactNode,
    right = false,
    hint?: React.ReactNode,
    from?: From,
  ) => (
    <SortableHead
      sortKey={key}
      active={sort === key ? sortDir : null}
      right={right}
      hint={hint}
      from={from}
      onSort={() => onSort(...nextSort(key, sort, sortDir))}
    >
      {label}
    </SortableHead>
  );

  return (
    <div
      className={cn("rounded-lg border transition-opacity", isPending && "opacity-50")}
      aria-busy={isPending}
    >
      <Table>
        <TableCaption className="sr-only">{t("caption")}</TableCaption>
        <TableHeader>
          <TableRow>
            {header("instrument", t("instrument"))}
            {header("status", t("status"), false, undefined, "xl")}
            {header("count", t("count"), true, undefined, "xl")}
            {header("period", t("period"), false, undefined, "xl")}
            {header(
              "invested",
              t("invested"),
              true,
              <InfoHint label={t("investedHintLabel")}>
                <span>{t("investedHint")}</span>
              </InfoHint>,
              "lg",
            )}
            {header("value", t("value"), true, undefined, "md")}
            {header("dividends", t("dividends"), true, undefined, "lg")}
            {header(
              "profit",
              t("profit"),
              true,
              <InfoHint label={t("profitHintLabel")}>
                <span>{t("profitHint")}</span>
              </InfoHint>,
            )}
            {header("profitPercent", "%", true, undefined, "md")}
            {/* Room for the chevron that marks a row as clickable. */}
            <TableHead aria-hidden className="w-6 px-0 max-md:hidden" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((cycle) => (
            <CycleRow key={cycle.id} cycle={cycle} showAccount={showAccount} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function SortableHead({
  sortKey,
  active,
  right,
  hint,
  from,
  onSort,
  children,
}: {
  sortKey: SortKey;
  active: SortDirection | null;
  right: boolean;
  hint?: React.ReactNode;
  /** The first breakpoint that shows the column; always shown without it. */
  from?: From;
  onSort: () => void;
  children: React.ReactNode;
}) {
  const Icon = active === "asc" ? ArrowUpIcon : active === "desc" ? ArrowDownIcon : ArrowUpDownIcon;
  return (
    <TableHead
      className={cn(right && "text-right", from && HIDDEN_BELOW[from])}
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

function CycleRow({ cycle, showAccount }: { cycle: InvestmentCycle; showAccount: boolean }) {
  const t = useTranslations("table");
  const { formatInteger, formatMonth } = useFormat();
  const { metrics } = cycle;
  const count = metrics.transactionCount;
  const router = useRouter();
  const search = useSearchParams().toString();
  const href = search ? `${cyclePath(cycle)}?${search}` : cyclePath(cycle);

  const openFromRow = (event: React.MouseEvent) => {
    // The link handles its own clicks.
    if (event.target instanceof Element && event.target.closest("a")) return;
    if (event.metaKey || event.ctrlKey) window.open(href, "_blank", "noopener");
    else router.push(href);
  };

  return (
    // The link in the first column opens by keyboard; clicking anywhere on the row is a convenience for the mouse.
    <TableRow className="cursor-pointer" onClick={openFromRow}>
      <TableCell className="w-full max-w-0 sm:w-auto sm:max-w-64">
        <Link
          href={href}
          className="flex w-full min-w-0 items-center gap-3 rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={
            cycle.cycleCount > 1
              ? t("showTransactionsCycle", { ticker: cycle.ticker, cycle: cycle.cycleIndex })
              : t("showTransactions", { ticker: cycle.ticker })
          }
        >
          <InstrumentIcon ticker={cycle.ticker} category={cycle.category} />
          <span className="flex min-w-0 flex-col">
            <span className="flex flex-wrap items-center gap-x-1.5 font-medium">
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
            {/* The status and period columns are hidden on narrow screens, so they move under the name. */}
            <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground xl:hidden">
              <StatusBadge status={cycle.status} />
              <span className="whitespace-nowrap">
                {formatMonth(cycle.openedAt)} –{" "}
                {cycle.closedAt ? formatMonth(cycle.closedAt) : t("now")}
              </span>
            </span>
          </span>
        </Link>
      </TableCell>
      <TableCell className="max-xl:hidden">
        <StatusBadge status={cycle.status} />
      </TableCell>
      <TableCell className="text-right max-xl:hidden">
        <Tooltip>
          <TooltipTrigger render={<Badge variant="secondary" className="tabular-nums" />}>
            <span className="sr-only">{t("transactionCount")} </span>×{formatInteger(count)}
          </TooltipTrigger>
          <TooltipContent>{t("summed", { count })}</TooltipContent>
        </Tooltip>
      </TableCell>
      <TableCell className="whitespace-nowrap max-xl:hidden">
        {formatMonth(cycle.openedAt)} – {cycle.closedAt ? formatMonth(cycle.closedAt) : t("now")}
      </TableCell>
      <TableCell className="text-right max-lg:hidden">
        <Money value={metrics.invested} />
      </TableCell>
      <TableCell className="text-right max-md:hidden">
        <Money value={metrics.value} />
      </TableCell>
      <TableCell className="text-right max-lg:hidden">
        <Money value={metrics.dividends} />
      </TableCell>
      <TableCell className="text-right font-medium">
        <Money value={metrics.profit} signed />
        {/* The percent and value columns are hidden on phones, so they move under the profit. */}
        <div className="text-xs font-normal md:hidden">
          <Percent value={metrics.profitPercent} />
          <div className="text-muted-foreground">
            <span className="sr-only">{t("value")}: </span>
            <Money value={metrics.value} />
          </div>
        </div>
      </TableCell>
      <TableCell className="text-right max-md:hidden">
        <Percent value={metrics.profitPercent} />
      </TableCell>
      <TableCell aria-hidden className="px-0 max-md:hidden">
        <ChevronRightIcon className="size-4 text-muted-foreground" />
      </TableCell>
    </TableRow>
  );
}
