"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { SectionTitle } from "@/components/common/headings";
import { InfoHint } from "@/components/common/info-hint";
import { Money } from "@/components/common/money";
import { Button } from "@/components/ui/button";
import { CalendarIcon } from "lucide-react";
import { enGB, pl, type Locale as CalendarLocale } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Locale } from "@/i18n/config";
import { useFormat } from "@/i18n/hooks";
import { SERIES_COLOR } from "@/lib/chart-colors";
import { dayAtNoon } from "@/lib/dates";
import {
  availablePresets,
  dateToDay,
  dayToDate,
  HistoryMetric,
  monthlySamples,
  rangeStart,
  sliceBetween,
  type HistoryPoint,
} from "@/lib/portfolio/history";
import { HistoryChart } from "./history-chart";

const METRICS = Object.values(HistoryMetric);

const CALENDAR_LOCALE: Record<Locale, CalendarLocale> = { pl, en: enGB };

export function HistorySection({ points: allPoints }: { points: HistoryPoint[] }) {
  const t = useTranslations("history");
  const { formatDate } = useFormat();
  const locale = useLocale();
  const [metric, setMetric] = useState(HistoryMetric.Value);
  const [tableOpen, setTableOpen] = useState(false);
  // Empty text means that side of the range is open.
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  // One day is not a history.
  if (allPoints.length < 2) return null;

  const firstDay = allPoints[0].date;
  const lastDay = allPoints[allPoints.length - 1].date;
  const presets = availablePresets(allPoints);
  // A preset is highlighted only while the chosen days are exactly its range.
  const activePreset = presets.find((p) => (rangeStart(p, lastDay) ?? "") === from && to === "");
  const points = sliceBetween(allPoints, from || null, to || null);

  const dates = points.map((p) => p.date);
  const series =
    metric === HistoryMetric.Value
      ? [
          {
            key: "value",
            label: t("value"),
            color: SERIES_COLOR.primary,
            values: points.map((p) => p.value),
          },
          {
            key: "deposits",
            label: t("deposits"),
            color: SERIES_COLOR.secondary,
            values: points.map((p) => p.deposits),
          },
        ]
      : [
          {
            key: "profit",
            label: t("profit"),
            color: SERIES_COLOR.primary,
            values: points.map((p) => p.profit),
          },
        ];
  // A single day is shown as one marker, none as a message.
  const hasChart = points.length >= 1;
  const label = hasChart
    ? t("chartLabel", {
        from: formatDate(dayAtNoon(dates[0])),
        to: formatDate(dayAtNoon(dates[dates.length - 1])),
      })
    : "";

  return (
    <section aria-labelledby="history-heading" className="space-y-3">
      <SectionTitle id="history-heading">{t("title")}</SectionTitle>
      <Card>
        <CardHeader className="gap-3 sm:flex sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-1.5">
            {t(`metrics.${metric}`)}
            <InfoHint label={t("hintLabel")}>
              <span>{t("hint")}</span>
            </InfoHint>
          </CardTitle>
          <ToggleGroup
            variant="outline"
            spacing={0}
            className="w-full sm:w-fit"
            aria-label={t("metricLabel")}
            value={[metric]}
            onValueChange={(value) => {
              // Clicking the active button again returns an empty list; one chart is always shown.
              const next = METRICS.find((m) => m === value[0]);
              if (next) setMetric(next);
            }}
          >
            {METRICS.map((m) => (
              <ToggleGroupItem key={m} value={m} className="flex-1 sm:flex-none">
                {t(`metrics.${m}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            {presets.length > 1 && (
              <ToggleGroup
                variant="outline"
                size="sm"
                spacing={1}
                className="max-w-full flex-wrap"
                aria-label={t("rangeLabel")}
                value={activePreset ? [activePreset] : []}
                onValueChange={(value) => {
                  const next = presets.find((p) => p === value[0]);
                  if (!next) return;
                  setFrom(rangeStart(next, lastDay) ?? "");
                  setTo("");
                }}
              >
                {presets.map((preset) => (
                  <ToggleGroupItem key={preset} value={preset}>
                    {t(`ranges.${preset}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
            <Popover>
              <PopoverTrigger
                render={<Button variant="outline" size="sm" className="justify-start gap-1.5" />}
              >
                <CalendarIcon className="size-4" aria-hidden />
                {from || to ? (
                  <span className="tabular-nums">
                    {formatDate(dayAtNoon(from || firstDay))} –{" "}
                    {formatDate(dayAtNoon(to || lastDay))}
                  </span>
                ) : (
                  t("pickRange")
                )}
              </PopoverTrigger>
              <PopoverContent side="bottom" align="start" className="w-auto gap-0 p-0">
                <Calendar
                  mode="range"
                  locale={CALENDAR_LOCALE[locale]}
                  weekStartsOn={1}
                  selected={
                    from || to
                      ? { from: dayToDate(from || firstDay), to: dayToDate(to || lastDay) }
                      : undefined
                  }
                  defaultMonth={dayToDate(from || lastDay)}
                  startMonth={dayToDate(firstDay)}
                  endMonth={dayToDate(lastDay)}
                  disabled={{ before: dayToDate(firstDay), after: dayToDate(lastDay) }}
                  onSelect={(range) => {
                    // The first click gives only the start: the end stays open until the second click.
                    setFrom(range?.from ? dateToDay(range.from) : "");
                    setTo(range?.to ? dateToDay(range.to) : "");
                  }}
                />
                {(from || to) && (
                  <div className="border-t p-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setFrom("");
                        setTo("");
                      }}
                    >
                      {t("clearRange")}
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>
          </div>
          {series.length > 1 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {series.map((s) => (
                <li key={s.key} className="flex items-center gap-2">
                  <span
                    className="h-0.5 w-4 rounded-full"
                    style={{ backgroundColor: s.color }}
                    aria-hidden
                  />
                  {s.label}
                </li>
              ))}
            </ul>
          )}
          {hasChart ? (
            <HistoryChart dates={dates} series={series} label={label} />
          ) : (
            <p className="flex h-40 items-center justify-center text-sm text-muted-foreground">
              {t("emptyRange")}
            </p>
          )}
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
                  <TableHead>{t("date")}</TableHead>
                  <TableHead className="text-right">{t("value")}</TableHead>
                  <TableHead className="text-right">{t("deposits")}</TableHead>
                  <TableHead className="text-right">{t("profit")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {monthlySamples(points)
                  .toReversed()
                  .map((p) => (
                    <TableRow key={p.date}>
                      <TableCell className="tabular-nums">
                        {formatDate(dayAtNoon(p.date))}
                      </TableCell>
                      <TableCell className="text-right">
                        <Money value={p.value} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Money value={p.deposits} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Money value={p.profit} signed />
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
