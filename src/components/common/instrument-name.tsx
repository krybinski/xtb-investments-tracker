import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface InstrumentNameProps {
  ticker: string;
  name: string;
  /** Which of the instrument's cycles this is, when it has more than one. */
  cycleLabel?: string;
  /** Account badge, when rows of several accounts are mixed. */
  accountProduct?: string;
  className?: string;
  /** Extra lines under the name. */
  children?: React.ReactNode;
}

/** Ticker and name of an instrument, next to its icon. */
export function InstrumentName({
  ticker,
  name,
  cycleLabel,
  accountProduct,
  className,
  children,
}: InstrumentNameProps) {
  return (
    <span className={cn("flex min-w-0 flex-col", className)}>
      <span className="flex flex-wrap items-center gap-x-1.5 font-medium">
        {ticker}
        {cycleLabel && (
          <span className="text-xs font-normal text-muted-foreground">{cycleLabel}</span>
        )}
        {accountProduct && (
          <Badge variant="outline" className="font-normal">
            {accountProduct}
          </Badge>
        )}
      </span>
      <span className="truncate text-xs text-muted-foreground">{name}</span>
      {children}
    </span>
  );
}
