"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { InfoHint } from "@/components/common/info-hint";
import { Money } from "@/components/common/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFormat } from "@/i18n/hooks";
import { SERIES_COLOR } from "@/lib/chart-colors";
import type { InstrumentShare } from "@/lib/portfolio/allocation";
import { cn } from "@/lib/utils";

const palette = [
  SERIES_COLOR.primary,
  SERIES_COLOR.secondary,
  "#109d8a",
  "#9062df",
  "#d74e80",
  "#d4a21d",
  "#38b6d6",
  "#709943",
];

function sliceColor(index: number) {
  // Space further hues by the golden angle instead of repeating the palette.
  return palette[index] ?? `hsl(${(index * 137.508) % 360} 60% 52%)`;
}

function chartSlices(items: InstrumentShare[]) {
  let offset = 0;
  return items.map((item, index) => {
    const start = offset;
    offset += item.share;
    const gap = items.length === 1 ? 0 : Math.min(0.2, item.share / 5);
    return { ...item, start, length: item.share - gap, color: sliceColor(index) };
  });
}

interface AllocationChartProps {
  items: InstrumentShare[];
  total: string;
}

export function AllocationChart({ items, total }: AllocationChartProps) {
  const t = useTranslations("allocation");
  const { formatShare } = useFormat();
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const active = items.find((item) => item.ticker === (hovered ?? selected));
  const interactions = (ticker: string) => ({
    onPointerEnter(event: React.PointerEvent) {
      if (event.pointerType === "mouse") setHovered(ticker);
    },
    onPointerLeave: () => setHovered(null),
    onClick() {
      setHovered(null);
      setSelected(selected === ticker ? null : ticker);
    },
  });
  const label = (share: number) => (share < 0.1 ? `<${formatShare(0.1)}` : formatShare(share));

  const slices = chartSlices(items);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          <h2>{t("title")}</h2>
          <InfoHint label={t("hintLabel")}>
            <span>{t("hint")}</span>
          </InfoHint>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid items-center gap-5 md:grid-cols-[2fr_3fr] lg:gap-10">
        <div className="relative mx-auto aspect-square w-full max-w-60 md:max-w-72">
          <svg viewBox="0 0 100 100" aria-hidden className="size-full -rotate-90" fill="none">
            {slices.map(({ ticker, start, length, color }) => (
              <circle
                key={ticker}
                cx="50"
                cy="50"
                r="40"
                pathLength="100"
                stroke={color}
                strokeWidth={active?.ticker === ticker ? 19 : 16}
                strokeDasharray={`${length} 100`}
                strokeDashoffset={-start}
                opacity={!active || active.ticker === ticker ? 1 : 0.5}
                className="cursor-pointer transition-[opacity,stroke-width]"
                {...interactions(ticker)}
              />
            ))}
          </svg>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-[20%] flex flex-col items-center justify-center gap-1 text-center"
          >
            <span className="max-w-full truncate text-xs text-muted-foreground">
              {active?.ticker ?? t("total")}
            </span>
            {active && (
              <span className="text-2xl font-semibold tabular-nums">{label(active.share)}</span>
            )}
            <Money
              value={active?.value ?? total}
              className={active ? "text-xs" : "font-semibold md:text-base"}
            />
          </div>
        </div>
        <div className="min-w-0">
          <span className="sr-only">
            {t("total")} <Money value={total} />
          </span>
          <ol aria-label={t("title")} className="max-h-76 divide-y overflow-y-auto">
            {slices.map(({ ticker, instrumentName, value, share, color }) => (
              <li key={ticker}>
                <button
                  type="button"
                  aria-pressed={selected === ticker}
                  className={cn(
                    "flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:gap-4",
                    active?.ticker === ticker && "bg-muted",
                  )}
                  {...interactions(ticker)}
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-x-3 lg:flex-row lg:items-baseline">
                    <span className="truncate font-medium lg:shrink-0">{ticker}</span>
                    <span className="truncate text-xs text-muted-foreground">{instrumentName}</span>
                  </span>
                  <Money value={value} className="text-xs text-muted-foreground sm:text-sm" />
                  <span className="w-14 text-right font-semibold tabular-nums">{label(share)}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}
