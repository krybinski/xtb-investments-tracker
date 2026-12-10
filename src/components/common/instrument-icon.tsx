import { BarChart3Icon, BuildingIcon, LayersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { instrumentKind, InstrumentKind, logoSource } from "@/lib/portfolio/instrument";
import { cn } from "@/lib/utils";
import { InstrumentLogo } from "./instrument-logo";

// Public Brandfetch client ID (free, from developers.brandfetch.com). Without it we show
// only the fallback icons.
const CLIENT_ID = process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID;

const KINDS: Record<InstrumentKind, { Icon: typeof BuildingIcon; tone: string }> = {
  [InstrumentKind.Stock]: {
    Icon: BuildingIcon,
    tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  [InstrumentKind.Etf]: {
    Icon: LayersIcon,
    tone: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  },
  [InstrumentKind.Other]: { Icon: BarChart3Icon, tone: "bg-muted text-muted-foreground" },
};

interface InstrumentIconProps {
  ticker: string;
  category: string;
  className?: string;
}

/**
 * Round instrument icon: the company logo from Brandfetch or, when there is none (no key, an exchange outside
 * the US, no logo in the service), a fallback icon by kind: stock, ETF or other instrument.
 *
 * The logo must be hotlinked straight from the CDN (Brandfetch's terms forbid caching and proxying), hence
 * a plain <img> rather than next/image. `fallback/404` returns an error instead of its own graphic, so that
 * our icon can take its place.
 */
export function InstrumentIcon({ ticker, category, className }: InstrumentIconProps) {
  const t = useTranslations("instrument");
  const kind = instrumentKind(category);
  const { Icon, tone } = KINDS[kind];
  const source = CLIENT_ID ? logoSource(ticker) : null;
  const placeholder = (
    <span className={cn("flex size-full items-center justify-center rounded-full", tone)}>
      <Icon className="size-4" aria-hidden />
    </span>
  );
  let content = placeholder;
  if (source) {
    const src = `https://cdn.brandfetch.io/${source.type}/${encodeURIComponent(source.value)}/w/64/h/64/fallback/404?c=${CLIENT_ID}`;
    // `key` resets the error state when the instrument changes.
    content = <InstrumentLogo key={src} src={src} fallback={placeholder} />;
  }
  return (
    <span className={cn("inline-flex size-8 shrink-0", className)} role="img" aria-label={t(kind)}>
      {content}
    </span>
  );
}
