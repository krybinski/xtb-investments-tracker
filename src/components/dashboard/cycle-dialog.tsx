"use client";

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
import { formatDate, formatInteger, formatPrice, formatQuantity, pluralPl } from "@/lib/format";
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
              cykl {cycle.cycleIndex} z {cycle.cycleCount}
            </Badge>
          )}
        </DialogTitle>
        <DialogDescription>
          {cycle.instrumentName} · {formatDate(cycle.openedAt)} –{" "}
          {cycle.closedAt ? formatDate(cycle.closedAt) : "teraz"} ·{" "}
          {formatInteger(metrics.transactionCount)}{" "}
          {pluralPl(metrics.transactionCount, "transakcja", "transakcje", "transakcji")} · konto{" "}
          {cycle.accountProduct}
        </DialogDescription>
      </DialogHeader>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="Zainwestowano">
          <Money value={metrics.invested} />
        </Stat>
        <Stat label="Wartość">
          <Money value={metrics.value} />
        </Stat>
        <Stat label="Dywidendy">
          <Money value={metrics.dividends} />
        </Stat>
        <Stat label="Prowizje i opłaty">
          <Money value={metrics.fees} />
        </Stat>
        <Stat label="Zysk / strata">
          <div className="flex flex-col">
            <Money value={metrics.profit} signed />
            <Percent value={metrics.profitPercent} />
          </div>
        </Stat>
      </dl>

      <section aria-labelledby="transactions-heading" className="space-y-2">
        <h3 id="transactions-heading" className="text-sm font-medium">
          Transakcje
        </h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">Wolumen</TableHead>
              <TableHead>Kupno i cena</TableHead>
              <TableHead>Sprzedaż i cena</TableHead>
              <TableHead className="text-right">Zakup</TableHead>
              <TableHead className="text-right">Wartość</TableHead>
              <TableHead className="text-right">Wynik</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map((t) => (
              <TableRow key={t.positionId}>
                <TableCell className="text-right tabular-nums">
                  {formatQuantity(t.volume)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <div>{formatDate(t.openedAt)}</div>
                  <div className="text-xs text-muted-foreground">
                    {formatPrice(t.openPrice, cycle.currency)}
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {t.closedAt ? (
                    <>
                      <div>{formatDate(t.closedAt)}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatPrice(t.closePrice, cycle.currency)}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-muted-foreground">otwarta</div>
                      <div className="text-xs text-muted-foreground">
                        teraz {formatPrice(t.closePrice, cycle.currency)}
                      </div>
                    </>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Money value={t.purchaseValue} />
                </TableCell>
                <TableCell className="text-right">
                  <Money value={t.value} />
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex flex-col items-end">
                    <Money value={t.profit} signed />
                    <Percent value={t.profitPercent} className="text-xs" />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="text-xs text-muted-foreground">
          {cycle.currency
            ? `Ceny za jednostkę są w walucie instrumentu (${cycle.currency}). `
            : "Ceny za jednostkę są w walucie instrumentu. "}
          Plik XTB nie podaje waluty, więc jest wywnioskowana z symbolu i kursu przeliczenia. Zakup,
          wartość i wynik są w PLN.
        </p>
      </section>

      {dividends.length > 0 && (
        <section aria-labelledby="dividends-heading" className="space-y-2">
          <h3 id="dividends-heading" className="text-sm font-medium">
            Dywidendy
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
