import { ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { ClickableRow } from "@/components/common/clickable-row";
import { CountBadge } from "@/components/common/count-badge";
import { CycleLink } from "@/components/common/cycle-link";
import { InfoHint } from "@/components/common/info-hint";
import { InstrumentIcon } from "@/components/common/instrument-icon";
import { InstrumentName } from "@/components/common/instrument-name";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useFormat } from "@/i18n/hooks";
import { cyclePath } from "@/lib/portfolio/cycle-route";
import { SortKey } from "@/lib/portfolio/query";
import type { InvestmentCycle } from "@/lib/portfolio/types";
import { PendingFrame } from "./investments-params";
import { SortableHead } from "./sortable-head";
import { StatusBadge } from "./status-badge";

/**
 * Below a breakpoint a column is hidden, so the table fits without sideways scrolling. Status and period then
 * show under the instrument's name, and on phones the percent and value show under the profit.
 */
const HIDDEN_BELOW = { md: "max-md:hidden", lg: "max-lg:hidden", xl: "max-xl:hidden" } as const;

interface InvestmentsTableProps {
  rows: InvestmentCycle[];
  /** Rows of several accounts are mixed, so each gets a badge with the account name. */
  showAccount: boolean;
  /** The list's state as a query string, so that going back from a cycle restores it. */
  search: string;
}

export function InvestmentsTable({ rows, showAccount, search }: InvestmentsTableProps) {
  const t = useTranslations("table");

  return (
    <PendingFrame>
      <Table>
        <TableCaption className="sr-only">{t("caption")}</TableCaption>
        <TableHeader>
          <TableRow>
            <SortableHead sortKey={SortKey.Instrument}>{t("instrument")}</SortableHead>
            <SortableHead sortKey={SortKey.Status} className={HIDDEN_BELOW.xl}>
              {t("status")}
            </SortableHead>
            <SortableHead sortKey={SortKey.Count} right className={HIDDEN_BELOW.xl}>
              {t("count")}
            </SortableHead>
            <SortableHead sortKey={SortKey.Period} className={HIDDEN_BELOW.xl}>
              {t("period")}
            </SortableHead>
            <SortableHead
              sortKey={SortKey.Invested}
              right
              className={HIDDEN_BELOW.lg}
              hint={
                <InfoHint label={t("investedHintLabel")}>
                  <span>{t("investedHint")}</span>
                </InfoHint>
              }
            >
              {t("invested")}
            </SortableHead>
            <SortableHead sortKey={SortKey.Value} right className={HIDDEN_BELOW.md}>
              {t("value")}
            </SortableHead>
            <SortableHead sortKey={SortKey.Dividends} right className={HIDDEN_BELOW.lg}>
              {t("dividends")}
            </SortableHead>
            <SortableHead
              sortKey={SortKey.Profit}
              right
              hint={
                <InfoHint label={t("profitHintLabel")}>
                  <span>{t("profitHint")}</span>
                </InfoHint>
              }
            >
              {t("profit")}
            </SortableHead>
            <SortableHead sortKey={SortKey.ProfitPercent} right className={HIDDEN_BELOW.md}>
              %
            </SortableHead>
            {/* Room for the chevron that marks a row as clickable. */}
            <TableHead aria-hidden className="w-6 px-0 max-md:hidden" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((cycle) => (
            <CycleRow key={cycle.id} cycle={cycle} showAccount={showAccount} search={search} />
          ))}
        </TableBody>
      </Table>
    </PendingFrame>
  );
}

function CycleRow({
  cycle,
  showAccount,
  search,
}: { cycle: InvestmentCycle } & Pick<InvestmentsTableProps, "showAccount" | "search">) {
  const t = useTranslations("table");
  const { formatInteger, formatMonth } = useFormat();
  const { metrics } = cycle;
  const count = metrics.transactionCount;
  const href = `${cyclePath(cycle)}${search}`;
  const period = `${formatMonth(cycle.openedAt)} – ${cycle.closedAt ? formatMonth(cycle.closedAt) : t("now")}`;

  return (
    <ClickableRow href={href}>
      <TableCell className="w-full max-w-0 sm:w-auto sm:max-w-64">
        <CycleLink cycle={cycle} href={href}>
          <InstrumentIcon ticker={cycle.ticker} category={cycle.category} />
          <InstrumentName
            ticker={cycle.ticker}
            name={cycle.instrumentName}
            cycleLabel={cycle.cycleCount > 1 ? t("cycle", { n: cycle.cycleIndex }) : undefined}
            accountProduct={showAccount ? cycle.accountProduct : undefined}
          >
            {/* The status and period columns are hidden on narrow screens, so they move under the name. */}
            <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground xl:hidden">
              <StatusBadge status={cycle.status} />
              <span className="whitespace-nowrap">{period}</span>
            </span>
          </InstrumentName>
        </CycleLink>
      </TableCell>
      <TableCell className="max-xl:hidden">
        <StatusBadge status={cycle.status} />
      </TableCell>
      <TableCell className="text-right max-xl:hidden">
        <CountBadge
          label={t("transactionCount")}
          count={formatInteger(count)}
          tooltip={t("summed", { count })}
        />
      </TableCell>
      <TableCell className="whitespace-nowrap max-xl:hidden">{period}</TableCell>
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
    </ClickableRow>
  );
}
