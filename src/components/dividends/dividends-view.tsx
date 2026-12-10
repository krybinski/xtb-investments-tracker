"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { InstrumentIcon } from "@/components/common/instrument-icon";
import { Money } from "@/components/common/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { INTL_LOCALE } from "@/i18n/config";
import { useFormat } from "@/i18n/hooks";
import { ALL_YEARS, type DividendPayer, type Dividends } from "@/lib/portfolio/dividends";
import { BarChart, type Bar } from "./bar-chart";

/** How many payers are listed before “show all”. */
const TOP_PAYERS = 10;

function Figure({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card size="sm" className={className}>
      <CardContent className="space-y-1">
        <div className="text-sm text-muted-foreground">{title}</div>
        <div className="text-xl font-semibold tracking-tight sm:text-2xl">{children}</div>
      </CardContent>
    </Card>
  );
}

export function DividendsView({ dividends }: { dividends: Dividends }) {
  const t = useTranslations("dividends");
  const { formatInteger } = useFormat();
  const [chosen, setChosen] = useState<string | null>(null);
  const { years } = dividends;

  const heading = <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>;
  if (years.length === 0) {
    return (
      <>
        {heading}
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {t("empty")}
          </CardContent>
        </Card>
      </>
    );
  }

  // The newest year unless another is chosen; a choice from another account may not exist here.
  const period =
    chosen !== null && dividends.payers[chosen] !== undefined ? chosen : String(years[0].year);
  const year = years.find((y) => String(y.year) === period);

  return (
    <>
      {heading}
      {years.length > 1 && (
        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={1}
          className="max-w-full flex-wrap"
          aria-label={t("periodLabel")}
          value={[period]}
          onValueChange={(value) => {
            // Clicking the active button again returns an empty list; one period is always shown.
            if (value[0]) setChosen(value[0]);
          }}
        >
          {years.map((y) => (
            <ToggleGroupItem key={y.year} value={String(y.year)}>
              {y.year}
            </ToggleGroupItem>
          ))}
          <ToggleGroupItem value={ALL_YEARS}>{t("allYears")}</ToggleGroupItem>
        </ToggleGroup>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Figure title={t("total")}>
          <Money value={dividends.total} />
        </Figure>
        <Figure title={t("inYear", { year: String((year ?? years[0]).year) })}>
          <Money value={(year ?? years[0]).total} />
        </Figure>
        <Figure title={t("payoutsCount")} className="max-sm:col-span-2">
          {formatInteger(year?.count ?? dividends.count)}
        </Figure>
      </div>

      <PeriodChart dividends={dividends} period={period} />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Payers key={period} payers={dividends.payers[period]} />
        <YearsTable dividends={dividends} />
      </div>
      <p className="text-xs text-muted-foreground">{t("note")}</p>
    </>
  );
}

/** Months of the chosen year, or the years next to each other. */
function PeriodChart({ dividends, period }: { dividends: Dividends; period: string }) {
  const t = useTranslations("dividends");
  const tag = INTL_LOCALE[useLocale()];
  const [tableOpen, setTableOpen] = useState(false);
  const year = dividends.years.find((y) => String(y.year) === period);

  const monthName = (month: number, width: "narrow" | "short" | "long") =>
    new Intl.DateTimeFormat(tag, { month: width, timeZone: "UTC" }).format(
      new Date(Date.UTC(2000, month, 15)),
    );
  const bars: Bar[] = year
    ? year.months.map((value, month) => ({
        key: `${year.year}-${month}`,
        axisLabel: monthName(month, "short"),
        narrowLabel: monthName(month, "narrow"),
        label: `${monthName(month, "long")} ${year.year}`,
        value: Number(value),
      }))
    : dividends.years.toReversed().map((y) => ({
        key: String(y.year),
        axisLabel: String(y.year),
        label: String(y.year),
        value: Number(y.total),
      }));
  const title = year ? t("monthly", { year: String(year.year) }) : t("yearly");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <BarChart bars={bars} label={title} />
        {/* In the all-years view the table below the chart already lists these figures. */}
        {year && (
          <>
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={tableOpen}
              onClick={() => setTableOpen((open) => !open)}
            >
              {tableOpen ? t("hideTable") : t("showTable")}
            </Button>
            {tableOpen && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("month")}</TableHead>
                    <TableHead className="text-right">{t("sum")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bars.map((bar) => (
                    <TableRow key={bar.key}>
                      <TableCell>{bar.label}</TableCell>
                      <TableCell className="text-right">
                        <Money value={bar.value} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function YearsTable({ dividends }: { dividends: Dividends }) {
  const t = useTranslations("dividends");
  const { formatInteger } = useFormat();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("yearsTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("year")}</TableHead>
              <TableHead className="text-right">{t("payouts")}</TableHead>
              <TableHead className="text-right">{t("sum")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dividends.years.map((y) => (
              <TableRow key={y.year}>
                <TableCell className="font-medium tabular-nums">{y.year}</TableCell>
                <TableCell className="text-right tabular-nums">{formatInteger(y.count)}</TableCell>
                <TableCell className="text-right">
                  <Money value={y.total} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>{t("total")}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatInteger(dividends.count)}
              </TableCell>
              <TableCell className="text-right">
                <Money value={dividends.total} />
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  );
}

function Payers({ payers }: { payers: DividendPayer[] }) {
  const t = useTranslations("dividends");
  const { formatDate, formatShare } = useFormat();
  const [all, setAll] = useState(false);
  const listed = all ? payers : payers.slice(0, TOP_PAYERS);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("payersTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {payers.length === 0 && <p className="text-sm text-muted-foreground">{t("emptyPeriod")}</p>}
        <ol className="space-y-3 text-sm">
          {listed.map((payer) => (
            <li key={payer.ticker ?? ""} className="space-y-1.5">
              <div className="flex items-center gap-3">
                <InstrumentIcon ticker={payer.ticker ?? ""} category={payer.category} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{payer.ticker ?? t("noSymbol")}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {payer.instrumentName}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("payments", { count: payer.count, date: formatDate(payer.lastPaidAt) })}
                  </span>
                </span>
                <span className="flex flex-col items-end">
                  <Money value={payer.total} className="font-medium" />
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatShare(payer.share)}
                  </span>
                </span>
              </div>
              {/* Decorative: the share is written above. */}
              <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div
                  className="h-full rounded-full bg-[var(--series-1)]"
                  style={{ width: `${Math.max(0, payer.share)}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
        {payers.length > TOP_PAYERS && (
          <Button variant="ghost" size="sm" aria-expanded={all} onClick={() => setAll((v) => !v)}>
            {all ? t("showTop") : t("showAll", { count: payers.length })}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
