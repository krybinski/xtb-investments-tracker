import { formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

type PercentProps = {
  /** Percent (23.19 means 23.19%). `null` means there is no base to compute from, shown as “—”. */
  value: number | null;
  className?: string;
};

export function Percent({ value, className }: PercentProps) {
  if (value === null) {
    return (
      <span className={cn("text-muted-foreground", className)} title="Brak podstawy obliczeń">
        —
      </span>
    );
  }
  return (
    <span
      className={cn(
        "tabular-nums whitespace-nowrap",
        value > 0 && "text-emerald-700 dark:text-emerald-400",
        value < 0 && "text-red-600 dark:text-red-400",
        className,
      )}
    >
      {formatSignedPercent(value)}
    </span>
  );
}
