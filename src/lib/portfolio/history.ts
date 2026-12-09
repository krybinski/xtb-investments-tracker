import { Decimal } from "decimal.js";
import { TIME_ZONE } from "@/i18n/config";
import type { PortfolioInput } from "./types";

// History of the portfolio state for every day, reconstructed from the operation history (no market prices).
//
// For each day: deposits = net deposits so far, cash = all cash operations so far, invested = purchase cost of the
// positions held that day. Value = cash + invested, so between the first and the last day it moves only with
// deposits, dividends, interest, fees and REALIZED results; price fluctuations of open positions are not known.
// The last day (the account's latest valuation) uses the real value of open positions, so the line ends where the
// KPIs say. Result = value − deposits, with taxes added back like in the KPIs.
// It is only faithful when the imports cover the account's history from its first deposit.

export type HistoryPoint = {
  /** `YYYY-MM-DD` (Warsaw time). */
  date: string;
  value: number;
  deposits: number;
  profit: number;
};

export type PortfolioHistory = {
  all: HistoryPoint[];
  byAccount: Record<number, HistoryPoint[]>;
};

const DAY_MS = 86_400_000;
const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const pad = (n: number) => String(n).padStart(2, "0");

/** A `YYYY-MM-DD` day as a local-midnight Date (what calendar widgets work with). */
export function dayToDate(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

/** The inverse of `dayToDate`: the calendar day a local Date points at. */
export function dateToDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const dayOf = (date: Date): string => dayFormat.format(date);

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

type Delta = { contributions: Decimal; cash: Decimal; taxes: Decimal; invested: Decimal };

const round = (d: Decimal) => d.toDecimalPlaces(2).toNumber();

function accountSeries(input: PortfolioInput, accountId: number): HistoryPoint[] {
  const account = input.accounts.find((a) => a.id === accountId);
  if (!account) return [];
  const endDay = dayOf(account.exportedAt);

  const deltas = new Map<string, Delta>();
  const at = (day: string) => {
    let delta = deltas.get(day);
    if (!delta) {
      const zero = new Decimal(0);
      delta = { contributions: zero, cash: zero, taxes: zero, invested: zero };
      deltas.set(day, delta);
    }
    return delta;
  };

  for (const row of input.cashDaily) {
    if (row.accountId !== accountId) continue;
    const delta = at(row.day);
    delta.contributions = delta.contributions.plus(row.contributions);
    delta.cash = delta.cash.plus(row.cash);
    delta.taxes = delta.taxes.plus(row.taxes);
  }
  for (const position of input.positions) {
    if (position.accountId !== accountId) continue;
    const opened = at(dayOf(position.openedAt));
    opened.invested = opened.invested.plus(position.purchaseValue);
    if (position.closedAt) {
      const closed = at(dayOf(position.closedAt));
      closed.invested = closed.invested.minus(position.purchaseValue);
    }
  }

  const days = [...deltas.keys()].toSorted();
  const start = days[0];
  if (start === undefined || start > endDay) return [];

  const points: HistoryPoint[] = [];
  let contributions = new Decimal(0);
  let cash = new Decimal(0);
  let taxes = new Decimal(0);
  let invested = new Decimal(0);
  for (let day = start; day <= endDay; day = addDays(day, 1)) {
    const delta = deltas.get(day);
    if (delta) {
      contributions = contributions.plus(delta.contributions);
      cash = cash.plus(delta.cash);
      taxes = taxes.plus(delta.taxes);
      invested = invested.plus(delta.invested);
    }
    // On the valuation day the real value of the open positions replaces their purchase cost.
    const holdings = day === endDay ? new Decimal(account.openValue) : invested;
    const value = cash.plus(holdings);
    points.push({
      date: day,
      value: round(value),
      deposits: round(contributions),
      profit: round(value.minus(contributions).minus(taxes)),
    });
  }
  return points;
}

/** Sums the accounts day by day. An account has nothing before its first day and keeps its last state after its end. */
function combine(series: readonly HistoryPoint[][]): HistoryPoint[] {
  const nonEmpty = series.filter((s) => s.length > 0);
  if (nonEmpty.length === 0) return [];
  const start = nonEmpty.map((s) => s[0].date).toSorted()[0];
  const end = nonEmpty
    .map((s) => s.at(-1)!.date)
    .toSorted()
    .at(-1)!;

  const points: HistoryPoint[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) {
    let value = new Decimal(0);
    let deposits = new Decimal(0);
    let profit = new Decimal(0);
    for (const s of nonEmpty) {
      if (day < s[0].date) continue;
      const point =
        s[Math.min(s.length - 1, Math.round((Date.parse(day) - Date.parse(s[0].date)) / DAY_MS))];
      value = value.plus(point.value);
      deposits = deposits.plus(point.deposits);
      profit = profit.plus(point.profit);
    }
    points.push({
      date: day,
      value: round(value),
      deposits: round(deposits),
      profit: round(profit),
    });
  }
  return points;
}

export function buildHistory(input: PortfolioInput): PortfolioHistory {
  const byAccount: Record<number, HistoryPoint[]> = {};
  for (const account of input.accounts) byAccount[account.id] = accountSeries(input, account.id);
  return { all: combine(Object.values(byAccount)), byAccount };
}

/** Last point of every month plus the very last point: a compact table view of the chart. */
export function monthlySamples(points: readonly HistoryPoint[]): HistoryPoint[] {
  return points.filter((p, i) => {
    const next = points[i + 1];
    return !next || next.date.slice(0, 7) !== p.date.slice(0, 7);
  });
}

// The calendar presets (week, month, year) are anchored to the last day of the history, i.e. the latest
// valuation, not to the system clock: with an export from a few days ago “this week” could otherwise be empty.
export const RANGE_PRESETS = ["week", "month", "1m", "3m", "ytd", "1y", "all"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

/** First day of a preset, counted back from the last day of the history. `null` means from the very start. */
export function rangeStart(preset: RangePreset, lastDay: string): string | null {
  switch (preset) {
    case "week": {
      // The week starts on Monday.
      const weekday = (new Date(`${lastDay}T00:00:00Z`).getUTCDay() + 6) % 7;
      return addDays(lastDay, -weekday);
    }
    case "month":
      return `${lastDay.slice(0, 7)}-01`;
    case "1m":
      return addDays(lastDay, -30);
    case "3m":
      return addDays(lastDay, -91);
    case "ytd":
      return `${lastDay.slice(0, 4)}-01-01`;
    case "1y":
      return addDays(lastDay, -365);
    case "all":
      return null;
  }
}

/** Points between two days, both inclusive; `null` leaves that side open. */
export function sliceBetween(
  points: readonly HistoryPoint[],
  from: string | null,
  to: string | null,
): HistoryPoint[] {
  return points.filter((p) => (from === null || p.date >= from) && (to === null || p.date <= to));
}

export function sliceRange(points: readonly HistoryPoint[], preset: RangePreset): HistoryPoint[] {
  const last = points.at(-1);
  if (!last) return [];
  return sliceBetween(points, rangeStart(preset, last.date), null);
}

/**
 * Presets that actually narrow the history to a drawable range (at least two days). A preset whose range equals an
 * earlier one is left out, and so is one that covers everything (that is “all”).
 */
export function availablePresets(points: readonly HistoryPoint[]): RangePreset[] {
  const seen = new Set<number>();
  return RANGE_PRESETS.filter((preset) => {
    if (preset === "all") return true;
    const n = sliceRange(points, preset).length;
    if (n < 2 || n >= points.length || seen.has(n)) return false;
    seen.add(n);
    return true;
  });
}
