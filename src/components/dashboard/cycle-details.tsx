"use client";

import { ArrowLeftIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { InstrumentIcon } from "@/components/common/instrument-icon";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useFormat } from "@/i18n/hooks";
import type { CycleTransaction, InvestmentCycle } from "@/lib/portfolio/types";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  );
}

// A partially closed position yields several transactions with the same position ID.
const transactionKey = (tx: CycleTransaction, index: number) =>
  `${tx.positionId}:${tx.closedAt?.getTime() ?? "open"}:${index}`;

/** The transactions on phones, where the table's money columns would be off screen. */
function TransactionList({
  transactions,
  currency,
}: {
  transactions: CycleTransaction[];
  currency: InvestmentCycle["currency"];
}) {
  const t = useTranslations("cycle");
  const { formatDate, formatPrice, formatQuantity } = useFormat();

  return (
    <ul className="divide-y rounded-lg border text-sm sm:hidden">
      {transactions.map((tx, index) => (
        <li key={transactionKey(tx, index)} className="flex justify-between gap-3 px-3 py-2">
          <div className="min-w-0 space-y-0.5">
            <div>
              {formatDate(tx.openedAt)} –{" "}
              {tx.closedAt ? formatDate(tx.closedAt) : t("openPosition")}
            </div>
            <div className="text-xs text-muted-foreground">
              {formatQuantity(tx.volume)} × {formatPrice(tx.openPrice, currency)} →{" "}
              {tx.closedAt
                ? formatPrice(tx.closePrice, currency)
                : t("nowPrice", { price: formatPrice(tx.closePrice, currency) })}
            </div>
            <div className="text-xs text-muted-foreground">
              {t("purchase")} <Money value={tx.purchaseValue} />
            </div>
            <div className="text-xs text-muted-foreground">
              {t("value")} <Money value={tx.value} />
            </div>
          </div>
          <div className="flex flex-col items-end">
            <Money value={tx.profit} signed className="font-medium" />
            <Percent value={tx.profitPercent} className="text-xs" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CycleDetails({ cycle }: { cycle: InvestmentCycle }) {
  const t = useTranslations("cycle");
  const { formatDate, formatPrice, formatQuantity } = useFormat();
  const { metrics } = cycle;
  // The list's filters, sorting and page travel in the URL, so going back restores them.
  const search = useSearchParams().toString();
  const transactions = cycle.transactions.toSorted(
    (a, b) => a.openedAt.getTime() - b.openedAt.getTime(),
  );
  const dividends = cycle.dividends.toSorted(
    (a, b) => a.occurredAt.getTime() - b.occurredAt.getTime(),
  );

  return (
    <div className="space-y-6">
      <Link
        href={search ? `/investments?${search}` : "/investments"}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "pointer-coarse:h-11")}
      >
        <ArrowLeftIcon aria-hidden data-icon="inline-start" />
        {t("back")}
      </Link>

      <div className="space-y-1">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">
          <InstrumentIcon ticker={cycle.ticker} category={cycle.category} />
          {cycle.ticker}
          <StatusBadge status={cycle.status} />
          {cycle.cycleCount > 1 && (
            <Badge variant="outline">
              {t("cycleOf", { n: cycle.cycleIndex, total: cycle.cycleCount })}
            </Badge>
          )}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("description", {
            name: cycle.instrumentName,
            from: formatDate(cycle.openedAt),
            to: cycle.closedAt ? formatDate(cycle.closedAt) : t("now"),
            count: metrics.transactionCount,
            account: cycle.accountProduct,
          })}
        </p>
      </div>

      <Card>
        <CardContent>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Stat label={t("invested")}>
              <Money value={metrics.invested} />
            </Stat>
            <Stat label={t("value")}>
              <Money value={metrics.value} />
            </Stat>
            <Stat label={t("dividends")}>
              <Money value={metrics.dividends} />
            </Stat>
            <Stat label={t("fees")}>
              <Money value={metrics.fees} />
            </Stat>
            <Stat label={t("profit")}>
              <div className="flex flex-col">
                <Money value={metrics.profit} signed />
                <Percent value={metrics.profitPercent} />
              </div>
            </Stat>
          </dl>
        </CardContent>
      </Card>

      <section aria-labelledby="transactions-heading" className="space-y-2">
        <h2 id="transactions-heading" className="text-lg font-semibold tracking-tight">
          {t("transactions")}
        </h2>
        <TransactionList transactions={transactions} currency={cycle.currency} />
        <div className="rounded-lg border max-sm:hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">{t("volume")}</TableHead>
                <TableHead>{t("buyAndPrice")}</TableHead>
                <TableHead>{t("sellAndPrice")}</TableHead>
                <TableHead className="text-right">{t("purchase")}</TableHead>
                <TableHead className="text-right">{t("value")}</TableHead>
                <TableHead className="text-right">{t("result")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((tx, index) => (
                <TableRow key={transactionKey(tx, index)}>
                  <TableCell className="text-right tabular-nums">
                    {formatQuantity(tx.volume)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div>{formatDate(tx.openedAt)}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatPrice(tx.openPrice, cycle.currency)}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {tx.closedAt ? (
                      <>
                        <div>{formatDate(tx.closedAt)}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatPrice(tx.closePrice, cycle.currency)}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-muted-foreground">{t("openPosition")}</div>
                        <div className="text-xs text-muted-foreground">
                          {t("nowPrice", { price: formatPrice(tx.closePrice, cycle.currency) })}
                        </div>
                      </>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Money value={tx.purchaseValue} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Money value={tx.value} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-col items-end">
                      <Money value={tx.profit} signed />
                      <Percent value={tx.profitPercent} className="text-xs" />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="text-xs text-muted-foreground">
          {cycle.currency ? t("priceNoteCurrency", { currency: cycle.currency }) : t("priceNote")}{" "}
          {t("currencyNote")}
        </p>
      </section>

      {dividends.length > 0 && (
        <section aria-labelledby="dividends-heading" className="space-y-2">
          <h2 id="dividends-heading" className="text-lg font-semibold tracking-tight">
            {t("dividends")}
          </h2>
          <ul className="divide-y rounded-lg border text-sm">
            {dividends.map((d, i) => (
              <li
                key={`${d.occurredAt.getTime()}-${i}`}
                className="flex justify-between px-3 py-1.5"
              >
                <span>{formatDate(d.occurredAt)}</span>
                <Money value={d.amount} signed />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
