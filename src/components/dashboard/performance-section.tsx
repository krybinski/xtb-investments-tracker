"use client";

import { ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { InfoHint } from "@/components/common/info-hint";
import { InstrumentIcon } from "@/components/common/instrument-icon";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cyclePath } from "@/lib/portfolio/cycle-route";
import type { Performance, RankedCycle } from "@/lib/portfolio/performance";

function RankingList({ title, items }: { title: string; items: RankedCycle[] }) {
  const t = useTranslations("performance");
  // The selected account stays selected on the cycle's page and after going back from it.
  const account = useSearchParams().get("account");
  const query = account === null ? "" : `?${new URLSearchParams({ account })}`;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("rankingEmpty")}</p>
      ) : (
        <ol className="divide-y rounded-lg border text-sm">
          {items.map((item, index) => (
            <li key={item.id}>
              <Link
                href={`${cyclePath(item)}${query}`}
                className="flex items-center gap-3 px-3 py-2 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
              >
                <span className="w-4 text-xs text-muted-foreground tabular-nums">{index + 1}</span>
                <InstrumentIcon ticker={item.ticker} category={item.category} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">
                    {item.ticker}
                    {item.cycleCount > 1 && (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        {t("cycle", { n: item.cycleIndex })}
                      </span>
                    )}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {item.instrumentName}
                  </span>
                </span>
                <span className="flex flex-col items-end">
                  <Money value={item.profit} signed className="font-medium" />
                  <Percent value={item.profitPercent} className="text-xs" />
                </span>
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function PerformanceSection({ performance }: { performance: Performance }) {
  const t = useTranslations("performance");
  const { best, worst, years, unrealized } = performance;
  if (best.length === 0 && worst.length === 0 && years.length === 0) return null;

  return (
    <section aria-labelledby="performance-heading" className="space-y-3">
      <h2 id="performance-heading" className="text-lg font-semibold tracking-tight">
        {t("title")}
      </h2>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("rankingTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RankingList title={t("best")} items={best} />
            <RankingList title={t("worst")} items={worst} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              {t("yearlyTitle")}
              <InfoHint label={t("yearlyHintLabel")}>
                <span>{t("yearlyHint")}</span>
              </InfoHint>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("year")}</TableHead>
                  <TableHead className="text-right max-sm:hidden">{t("trades")}</TableHead>
                  <TableHead className="text-right max-sm:hidden">{t("dividends")}</TableHead>
                  <TableHead className="text-right max-sm:hidden">{t("fees")}</TableHead>
                  <TableHead className="text-right">{t("total")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {years.map((row) => (
                  <TableRow key={row.year}>
                    <TableCell className="font-medium tabular-nums">{row.year}</TableCell>
                    <TableCell className="text-right max-sm:hidden">
                      <Money value={row.trades} signed />
                    </TableCell>
                    <TableCell className="text-right max-sm:hidden">
                      <Money value={row.dividends} signed />
                    </TableCell>
                    <TableCell className="text-right max-sm:hidden">
                      <Money value={row.fees} signed />
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      <Money value={row.total} signed />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>{t("unrealized")}</span>
              <Money value={unrealized} signed />
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
