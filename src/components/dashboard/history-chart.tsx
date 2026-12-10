"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useFormat } from "@/i18n/hooks";
import { CHART_AXIS, CHART_GRID } from "@/lib/chart-colors";
import { dayAtNoon } from "@/lib/dates";
import { niceScale, tickIndices } from "@/lib/chart-scale";

export interface ChartSeries {
  key: string;
  label: string;
  /** CSS color, e.g. `var(--series-1)`. */
  color: string;
  values: number[];
}

interface Props {
  /** `YYYY-MM-DD`, one per value. */
  dates: string[];
  series: ChartSeries[];
  /** Accessible description of the whole chart. */
  label: string;
  height?: number;
}

const MARGIN = { top: 12, right: 12, bottom: 24, left: 44 };

/**
 * Line chart on one value axis: 2px lines, a crosshair that snaps to the nearest day, one tooltip with every series,
 * an end marker with a surface ring. Works with the pointer and with the arrow keys.
 */
export function HistoryChart({ dates, series, label, height = 260 }: Props) {
  const { formatPln, formatAxisDate, formatCompact, formatDate } = useFormat();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const tooltipId = useId();

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const count = dates.length;
  const all = series.flatMap((s) => s.values);
  // Lines need no zero baseline, but this data starts at zero, so the axis always includes it.
  const scale = niceScale(Math.min(0, ...all), Math.max(0, ...all));
  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerHeight = height - MARGIN.top - MARGIN.bottom;
  const x = (i: number) =>
    MARGIN.left + (count < 2 ? innerWidth / 2 : (i / (count - 1)) * innerWidth);
  const y = (v: number) =>
    MARGIN.top + innerHeight - ((v - scale.min) / (scale.max - scale.min)) * innerHeight;

  const longRange = count > 365;
  const xTicks = tickIndices(count, width < 480 ? 3 : 5);

  const moveTo = (clientX: number) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect || innerWidth === 0) return;
    const ratio = (clientX - rect.left - MARGIN.left) / innerWidth;
    setActive(Math.min(count - 1, Math.max(0, Math.round(ratio * (count - 1)))));
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = event.shiftKey ? 7 : 1;
    const move = (to: number) => {
      event.preventDefault();
      setActive(Math.min(count - 1, Math.max(0, to)));
    };
    if (event.key === "ArrowLeft") move((active ?? count) - step);
    else if (event.key === "ArrowRight") move((active ?? -1) + step);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(count - 1);
    else if (event.key === "Escape") setActive(null);
  };

  const shown = active ?? count - 1;
  const valueText = `${formatDate(dayAtNoon(dates[shown]))}: ${series
    .map((s) => `${s.label} ${formatPln(s.values[shown])}`)
    .join(", ")}`;
  const tooltipLeft = active === null ? 0 : x(active);
  const flip = active !== null && tooltipLeft > width / 2;

  return (
    <div
      ref={wrapperRef}
      className="relative"
      style={{ height }}
      // The arrow keys move through the days, which is what a slider is: it makes the chart keyboard-reachable.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native range input cannot carry the SVG and the tooltip
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={Math.max(0, count - 1)}
      aria-valuenow={active ?? count - 1}
      aria-valuetext={valueText}
      aria-describedby={active === null ? undefined : tooltipId}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
      onPointerMove={(e) => moveTo(e.clientX)}
      onPointerDown={(e) => moveTo(e.clientX)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
    >
      {width > 0 && (
        <svg width={width} height={height} aria-hidden className="block touch-pan-y">
          {scale.ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke={tick === 0 ? CHART_AXIS : CHART_GRID}
                strokeWidth={1}
              />
              <text
                x={MARGIN.left - 8}
                y={y(tick)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-muted-foreground text-[11px]"
              >
                {formatCompact(tick)}
              </text>
            </g>
          ))}
          {xTicks.map((i, n) => (
            <text
              key={i}
              x={x(i)}
              y={height - 6}
              textAnchor={n === 0 ? "start" : n === xTicks.length - 1 ? "end" : "middle"}
              className="fill-muted-foreground text-[11px]"
            >
              {formatAxisDate(dayAtNoon(dates[i]), longRange)}
            </text>
          ))}
          {series.map((s) => (
            <polyline
              key={s.key}
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {active !== null && (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={MARGIN.top}
              y2={MARGIN.top + innerHeight}
              stroke={CHART_AXIS}
              strokeWidth={1}
            />
          )}
          {/* The marker is the current state, or the hovered day. The 2px ring is in the card's surface color. */}
          {series.map((s) => {
            const i = active ?? count - 1;
            return (
              <circle
                key={s.key}
                cx={x(i)}
                cy={y(s.values[i])}
                r={4}
                fill={s.color}
                stroke="var(--card)"
                strokeWidth={2}
              />
            );
          })}
        </svg>
      )}
      {active !== null && (
        <output
          id={tooltipId}
          className="pointer-events-none absolute top-2 block z-10 min-w-40 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
          style={flip ? { right: width - tooltipLeft + 12 } : { left: tooltipLeft + 12 }}
        >
          <div className="mb-1 text-muted-foreground">{formatDate(dayAtNoon(dates[active]))}</div>
          <ul className="space-y-0.5">
            {series.map((s) => (
              <li key={s.key} className="flex items-center gap-2">
                <span
                  className="h-0.5 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: s.color }}
                  aria-hidden
                />
                <span className="font-semibold tabular-nums">{formatPln(s.values[active])}</span>
                <span className="text-muted-foreground">{s.label}</span>
              </li>
            ))}
          </ul>
        </output>
      )}
    </div>
  );
}
