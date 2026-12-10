import { useFormat } from "@/i18n/hooks";
import { toneClass } from "@/lib/tone";
import { cn } from "@/lib/utils";

interface MoneyProps {
  value: string | number;
  /** Shows the +/− sign. Color alone is not enough (accessibility), so the sign always accompanies the color. */
  signed?: boolean;
  className?: string;
}

export function Money({ value, signed = false, className }: MoneyProps) {
  const { formatPln, formatSignedPln } = useFormat();
  return (
    <span
      className={cn(
        "tabular-nums whitespace-nowrap",
        signed && toneClass(Number(value)),
        className,
      )}
    >
      {signed ? formatSignedPln(value) : formatPln(value)}
    </span>
  );
}
