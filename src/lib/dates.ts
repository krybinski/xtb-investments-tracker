import { TIME_ZONE } from "@/i18n/config";

// Calendar days in Warsaw time, as `YYYY-MM-DD` text.

const DAY_MS = 86_400_000;
const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const dayOf = (date: Date): string => dayFormat.format(date);

export const yearOf = (date: Date): number => Number(dayOf(date).slice(0, 4));

/** Month of the year, 0-11. */
export const monthOf = (date: Date): number => Number(dayOf(date).slice(5, 7)) - 1;

/** Noon UTC of a day: a moment that formats as that day in Warsaw. */
export const dayAtNoon = (day: string): Date => new Date(`${day}T12:00:00Z`);

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
