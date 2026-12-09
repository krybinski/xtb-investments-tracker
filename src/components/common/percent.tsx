import { formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

type PercentProps = {
  /** Procent (23.19 oznacza 23,19%). `null` oznacza brak podstawy do obliczenia, czyli „—”. */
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
