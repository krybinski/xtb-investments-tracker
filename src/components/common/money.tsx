"use client";

import { useFormat } from "@/i18n/hooks";
import { cn } from "@/lib/utils";

type MoneyProps = {
  value: string | number;
  /** Shows the +/− sign. Color alone is not enough (accessibility), so the sign always accompanies the color. */
  signed?: boolean;
  className?: string;
};

export function Money({ value, signed = false, className }: MoneyProps) {
  const { formatPln, formatSignedPln } = useFormat();
  const n = Number(value);
  return (
    <span
      className={cn(
        "tabular-nums whitespace-nowrap",
        signed && n > 0 && "text-emerald-700 dark:text-emerald-400",
        signed && n < 0 && "text-red-600 dark:text-red-400",
        className,
      )}
    >
      {signed ? formatSignedPln(value) : formatPln(value)}
    </span>
  );
}
