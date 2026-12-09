"use client";

import { useState } from "react";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import { InfoHint } from "@/components/common/info-hint";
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
import { formatInteger, formatMonth, pluralPl } from "@/lib/format";
import type { InvestmentCycle } from "@/lib/portfolio/types";
import { cn } from "@/lib/utils";
import { CycleDialog } from "./cycle-dialog";
import { StatusBadge } from "./status-badge";

type InvestmentsTableProps = {
  rows: InvestmentCycle[];
  /** Przy widoku wszystkich kont wiersz dostaje badge z nazwą konta. */
  showAccount: boolean;
  isPending: boolean;
};

export function InvestmentsTable({ rows, showAccount, isPending }: InvestmentsTableProps) {
  // Trzymamy cały cykl (a nie samo id), żeby treść modala nie znikała w trakcie animacji zamykania.
  const [selected, setSelected] = useState<InvestmentCycle | null>(null);
  const [open, setOpen] = useState(false);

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
          <TableCaption className="sr-only">
            Cykle inwestycji. Kliknij wiersz, aby zobaczyć pojedyncze transakcje.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Instrument</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">
                <abbr title="Liczba zsumowanych transakcji" className="no-underline">
                  Tr.
                </abbr>
              </TableHead>
              <TableHead>Okres</TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center justify-end gap-1">
                  Zainwestowano
                  <InfoHint label="Jak liczona jest kwota zainwestowana">
                    <span>Koszt zakupu wszystkich transakcji cyklu, w PLN.</span>
                  </InfoHint>
                </span>
              </TableHead>
              <TableHead className="text-right">Wartość</TableHead>
              <TableHead className="text-right">Dywidendy</TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center justify-end gap-1">
                  Zysk / strata
                  <InfoHint label="Jak liczony jest zysk lub strata">
                    <span>Wartość − zainwestowano + dywidendy + prowizje i opłaty.</span>
                  </InfoHint>
                </span>
              </TableHead>
              <TableHead className="text-right">%</TableHead>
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

function CycleRow({
  cycle,
  showAccount,
  onOpen,
}: {
  cycle: InvestmentCycle;
  showAccount: boolean;
  onOpen: (cycle: InvestmentCycle) => void;
}) {
  const { metrics } = cycle;
  const count = metrics.transactionCount;

  return (
    // Klawiaturą otwiera się przycisk w pierwszej kolumnie, a kliknięcie w dowolne miejsce wiersza to wygoda dla myszy.
    <TableRow className="cursor-pointer" onClick={() => onOpen(cycle)}>
      <TableCell className="max-w-64">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(cycle);
          }}
          className="flex w-full min-w-0 flex-col rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={`Pokaż transakcje: ${cycle.ticker}${cycle.cycleCount > 1 ? `, cykl ${cycle.cycleIndex}` : ""}`}
        >
          <span className="flex items-center gap-1.5 font-medium">
            {cycle.ticker}
            {cycle.cycleCount > 1 && (
              <span className="text-xs font-normal text-muted-foreground">
                cykl {cycle.cycleIndex}
              </span>
            )}
            {showAccount && (
              <Badge variant="outline" className="font-normal">
                {cycle.accountProduct}
              </Badge>
            )}
          </span>
          <span className="truncate text-xs text-muted-foreground">{cycle.instrumentName}</span>
        </button>
      </TableCell>
      <TableCell>
        <StatusBadge status={cycle.status} />
      </TableCell>
      <TableCell className="text-right">
        <Tooltip>
          <TooltipTrigger render={<Badge variant="secondary" className="tabular-nums" />}>
            <span className="sr-only">Liczba transakcji: </span>×{formatInteger(count)}
          </TooltipTrigger>
          <TooltipContent>
            Zsumowano {formatInteger(count)}{" "}
            {pluralPl(count, "transakcję", "transakcje", "transakcji")}
          </TooltipContent>
        </Tooltip>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {formatMonth(cycle.openedAt)} – {cycle.closedAt ? formatMonth(cycle.closedAt) : "teraz"}
      </TableCell>
      <TableCell className="text-right">
        <Money value={metrics.invested} />
      </TableCell>
      <TableCell className="text-right">
        <Money value={metrics.value} />
      </TableCell>
      <TableCell className="text-right">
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
