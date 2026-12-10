import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/hooks";
import { toneClass } from "@/lib/tone";
import { cn } from "@/lib/utils";

interface PercentProps {
  /** Percent (23.19 means 23.19%). `null` means there is no base to compute from, shown as “—”. */
  value: number | null;
  className?: string;
}

export function Percent({ value, className }: PercentProps) {
  const t = useTranslations("common");
  const { formatSignedPercent } = useFormat();
  if (value === null) {
    return (
      <span className={cn("text-muted-foreground", className)} title={t("noBasis")}>
        —
      </span>
    );
  }
  return (
    <span className={cn("tabular-nums whitespace-nowrap", toneClass(value), className)}>
      {formatSignedPercent(value)}
    </span>
  );
}
