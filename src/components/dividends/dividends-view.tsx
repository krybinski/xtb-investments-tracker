import { useLocale, useTranslations } from "next-intl";
import { FigureCard } from "@/components/common/figure-card";
import { PageTitle } from "@/components/common/headings";
import { InstrumentIcon } from "@/components/common/instrument-icon";
import { Money } from "@/components/common/money";
import { ShowMore, ShowMoreExtra, ShowMoreToggle } from "@/components/common/show-more";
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
import { INTL_LOCALE } from "@/i18n/config";
import { useFormat } from "@/i18n/hooks";
import {
  ALL_YEARS,
  type DividendPayer,
  type Dividends,
  type DividendYear,
} from "@/lib/portfolio/dividends";
import type { Bar } from "./bar-chart";
import { PeriodChart } from "./period-chart";
import { PeriodTabs } from "./period-tabs";

/** How many payers are listed before “show all”. */
const TOP_PAYERS = 10;

export function DividendsView({ dividends }: { dividends: Dividends }) {
  const t = useTranslations("dividends");
  const { years } = dividends;
  const heading = <PageTitle>{t("title")}</PageTitle>;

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

  // Newest year first, which is also the one shown at the start.
  const periods = years.map((year) => ({
    value: String(year.year),
    label: String(year.year),
    content: <PeriodView dividends={dividends} year={year} />,
  }));
  if (years.length > 1) {
    periods.push({
      value: ALL_YEARS,
      label: t("allYears"),
      content: <PeriodView dividends={dividends} year={null} />,
    });
  }

  return (
    <>
      {heading}
      <PeriodTabs label={t("periodLabel")} periods={periods} />
      <p className="text-xs text-muted-foreground">{t("note")}</p>
    </>
  );
}

/** One chosen year, or all of them (`year === null`). */
function PeriodView({ dividends, year }: { dividends: Dividends; year: DividendYear | null }) {
  const t = useTranslations("dividends");
  const tag = INTL_LOCALE[useLocale()];
  const { formatInteger } = useFormat();
  const period = year === null ? ALL_YEARS : String(year.year);
  // With all years chosen, the second figure is about the newest one.
  const figureYear = year ?? dividends.years[0];

  // Month names are written here, on the server, so the browser's `Intl` data cannot make them differ.
  const monthName = (month: number, width: "narrow" | "short" | "long") =>
    new Intl.DateTimeFormat(tag, { month: width, timeZone: "UTC" }).format(
      new Date(Date.UTC(2000, month, 15)),
    );
  // Months of the chosen year, or the years next to each other.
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

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <FigureCard title={t("total")}>
          <Money value={dividends.total} />
        </FigureCard>
        <FigureCard title={t("inYear", { year: String(figureYear.year) })}>
          <Money value={figureYear.total} />
        </FigureCard>
        <FigureCard title={t("payoutsCount")} className="max-sm:col-span-2">
          {formatInteger(year?.count ?? dividends.count)}
        </FigureCard>
      </div>

      <PeriodChart
        title={year ? t("monthly", { year: period }) : t("yearly")}
        bars={bars}
        // With all years shown, the table below the chart already lists these figures.
        withTable={year !== null}
      />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* The key closes a long list again when the period changes. */}
        <Payers key={period} payers={dividends.payers[period]} />
        <YearsTable dividends={dividends} />
      </div>
    </>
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

const payerRow = (payer: DividendPayer) => <PayerRow key={payer.ticker ?? ""} payer={payer} />;

function Payers({ payers }: { payers: DividendPayer[] }) {
  const t = useTranslations("dividends");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("payersTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <ShowMore>
          {payers.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("emptyPeriod")}</p>
          )}
          <ol className="space-y-3 text-sm">
            {payers.slice(0, TOP_PAYERS).map(payerRow)}
            <ShowMoreExtra>{payers.slice(TOP_PAYERS).map(payerRow)}</ShowMoreExtra>
          </ol>
          {payers.length > TOP_PAYERS && (
            <ShowMoreToggle
              showAll={t("showAll", { count: payers.length })}
              showTop={t("showTop")}
            />
          )}
        </ShowMore>
      </CardContent>
    </Card>
  );
}

function PayerRow({ payer }: { payer: DividendPayer }) {
  const t = useTranslations("dividends");
  const { formatDate, formatShare } = useFormat();

  return (
    <li className="space-y-1.5">
      <div className="flex items-center gap-3">
        <InstrumentIcon ticker={payer.ticker ?? ""} category={payer.category} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{payer.ticker ?? t("noSymbol")}</span>
          <span className="truncate text-xs text-muted-foreground">{payer.instrumentName}</span>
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
  );
}
