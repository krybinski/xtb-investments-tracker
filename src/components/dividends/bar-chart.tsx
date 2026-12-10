"use client";

import { useState, useSyncExternalStore } from "react";
import { useFormat } from "@/i18n/hooks";
import { CHART_AXIS, CHART_GRID } from "@/lib/chart-colors";
import { niceScale } from "@/lib/chart-scale";
import { cn } from "@/lib/utils";

export interface Bar {
  key: string;
  /** Short text under the bar. */
  axisLabel: string;
  /** Used instead of `axisLabel` when the columns are too narrow for it. */
  narrowLabel?: string;
  /** Full name of the period, for the tooltip. */
  label: string;
  value: number;
}

const noSubscription = () => () => {};
/** `false` on the server and while hydrating. */
const useInBrowser = () =>
  useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

/**
 * Bar chart of one series. Each column is a button, so the value shows on hover, on tap and from the keyboard;
 * the whole column is the target, not only the bar.
 */
export function BarChart({ bars, label }: { bars: Bar[]; label: string }) {
  const { formatCompact, formatPln } = useFormat();
  const [active, setActive] = useState<number | null>(null);
  const inBrowser = useInBrowser();

  const values = bars.map((b) => b.value);
  const scale = niceScale(Math.min(0, ...values), Math.max(0, ...values));
  const at = (value: number) => ((value - scale.min) / (scale.max - scale.min)) * 100;
  const zero = at(0);
  // The bars may be fewer in another period, so a remembered one can be gone.
  const shown = active === null ? undefined : bars[active];

  return (
    <section aria-label={label} className="flex gap-2 pt-2">
      <div aria-hidden className="relative h-56 w-10 shrink-0 text-[11px] text-muted-foreground">
        {scale.ticks.map((tick) => (
          <span
            key={tick}
            className="absolute right-0 translate-y-1/2 tabular-nums"
            style={{ bottom: `${at(tick)}%` }}
          >
            {/* Compact numbers differ between the server's and the browser's `Intl` data (`1k`, `1K`). */}
            {inBrowser && formatCompact(tick)}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative h-56" onPointerLeave={() => setActive(null)}>
          {scale.ticks.map((tick) => (
            <div
              key={tick}
              aria-hidden
              className="absolute inset-x-0 h-px"
              style={{
                bottom: `${at(tick)}%`,
                backgroundColor: tick === 0 ? CHART_AXIS : CHART_GRID,
              }}
            />
          ))}
          <div className="absolute inset-0 flex gap-0.5">
            {bars.map((bar, i) => (
              <button
                key={bar.key}
                type="button"
                aria-label={`${bar.label}: ${formatPln(bar.value)}`}
                className="relative flex-1 rounded-sm outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50"
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                {bar.value !== 0 && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute left-1/2 w-full max-w-6 -translate-x-1/2 bg-[var(--series-1)]",
                      bar.value > 0 ? "rounded-t-[4px]" : "rounded-b-[4px]",
                    )}
                    style={{
                      bottom: `${Math.min(zero, at(bar.value))}%`,
                      // A tiny payout must still be visible.
                      height: `max(2px, ${Math.abs(at(bar.value) - zero)}%)`,
                    }}
                  />
                )}
              </button>
            ))}
          </div>
          {shown && (
            <div
              aria-hidden
              className="pointer-events-none absolute top-0 z-10 rounded-lg border bg-popover px-3 py-2 text-xs whitespace-nowrap text-popover-foreground shadow-md"
              style={{
                left: `${((active! + 0.5) / bars.length) * 100}%`,
                // Kept inside the chart: anchored to the left, the middle or the right of its column.
                transform: `translateX(-${((active! + 0.5) / bars.length) * 100}%)`,
              }}
            >
              <div className="text-muted-foreground">{shown.label}</div>
              <div className="font-semibold tabular-nums">{formatPln(shown.value)}</div>
            </div>
          )}
        </div>
        <div aria-hidden className="@container mt-1 flex gap-0.5 text-[11px] text-muted-foreground">
          {bars.map((bar) => (
            <span key={bar.key} className="min-w-0 flex-1 text-center">
              <span className="@max-[16rem]:hidden">{bar.axisLabel}</span>
              <span className="@min-[16rem]:hidden">{bar.narrowLabel ?? bar.axisLabel}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
