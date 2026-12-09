"use client";

import { useTranslations } from "next-intl";
import { InstrumentIcon } from "@/components/common/instrument-icon";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useFormat } from "@/i18n/hooks";
import type { InvestmentCycle } from "@/lib/portfolio/types";
import { StatusBadge } from "./status-badge";

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  );
}

type CycleDialogProps = {
  cycle: InvestmentCycle | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CycleDialog({ cycle, open, onOpenChange }: CycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-dvh content-start overflow-y-auto max-sm:inset-0 max-sm:h-dvh max-sm:max-w-none max-sm:translate-0 max-sm:rounded-none sm:max-h-[90dvh] sm:max-w-4xl">
        {cycle && <CycleDetails cycle={cycle} />}
      </DialogContent>
    </Dialog>
  );
}

function CycleDetails({ cycle }: { cycle: InvestmentCycle }) {
  const t = useTranslations("cycle");
  const { formatDate, formatPrice, formatQuantity } = useFormat();
  const { metrics } = cycle;
  const transactions = cycle.transactions.toSorted(
    (a, b) => a.openedAt.getTime() - b.openedAt.getTime(),
  );
  const dividends = cycle.dividends.toSorted(
    (a, b) => a.occurredAt.getTime() - b.occurredAt.getTime(),
  );

  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle className="flex flex-wrap items-center gap-2 text-base">
          <InstrumentIcon ticker={cycle.ticker} category={cycle.category} />
          {cycle.ticker}
          <StatusBadge status={cycle.status} />
          {cycle.cycleCount > 1 && (
            <Badge variant="outline">
              {t("cycleOf", { n: cycle.cycleIndex, total: cycle.cycleCount })}
            </Badge>
          )}
        </DialogTitle>
        <DialogDescription>
          {t("description", {
            name: cycle.instrumentName,
            from: formatDate(cycle.openedAt),
            to: cycle.closedAt ? formatDate(cycle.closedAt) : t("now"),
            count: metrics.transactionCount,
            account: cycle.accountProduct,
          })}
        </DialogDescription>
      </DialogHeader>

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

      <section aria-labelledby="transactions-heading" className="space-y-2">
        <h3 id="transactions-heading" className="text-sm font-medium">
          {t("transactions")}
        </h3>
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
              // A partially closed position yields several transactions with the same position ID.
              <TableRow key={`${tx.positionId}:${tx.closedAt?.getTime() ?? "open"}:${index}`}>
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
        <p className="text-xs text-muted-foreground">
          {cycle.currency ? t("priceNoteCurrency", { currency: cycle.currency }) : t("priceNote")}{" "}
          {t("currencyNote")}
        </p>
      </section>

      {dividends.length > 0 && (
        <section aria-labelledby="dividends-heading" className="space-y-2">
          <h3 id="dividends-heading" className="text-sm font-medium">
            {t("dividends")}
          </h3>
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
    </>
  );
}
