"use client";

import { BarChart3Icon, BuildingIcon, LayersIcon } from "lucide-react";
import { useState } from "react";
import {
  instrumentKind,
  logoSource,
  type InstrumentKind,
  type LogoSource,
} from "@/lib/portfolio/instrument";
import { cn } from "@/lib/utils";

// Public Brandfetch client ID (free, from developers.brandfetch.com). Without it we show
// only the fallback icons.
const CLIENT_ID = process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID;

const KINDS: Record<InstrumentKind, { label: string; Icon: typeof BuildingIcon; tone: string }> = {
  stock: {
    label: "Akcja",
    Icon: BuildingIcon,
    tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  etf: {
    label: "ETF",
    Icon: LayersIcon,
    tone: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  },
  other: { label: "Inny instrument", Icon: BarChart3Icon, tone: "bg-muted text-muted-foreground" },
};

type InstrumentIconProps = {
  ticker: string;
  category: string;
  className?: string;
};

/**
 * Round instrument icon: the company logo from Brandfetch or, when there is none (no key, an exchange outside
 * the US, no logo in the service), a fallback icon by kind: stock, ETF or other instrument.
 *
 * The logo must be hotlinked straight from the CDN (Brandfetch's terms forbid caching and proxying), hence
 * a plain <img> rather than next/image. `fallback/404` returns an error instead of its own graphic, so that
 * `onError` can swap in our icon.
 */
export function InstrumentIcon({ ticker, category, className }: InstrumentIconProps) {
  const source = CLIENT_ID ? logoSource(ticker) : null;
  return (
    <span
      className={cn("inline-flex size-8 shrink-0", className)}
      role="img"
      aria-label={label(category)}
    >
      {source ? (
        // `key` resets the error state when the instrument changes.
        <Logo key={`${source.type}:${source.value}`} source={source} category={category} />
      ) : (
        <Placeholder category={category} />
      )}
    </span>
  );
}

const label = (category: string) => KINDS[instrumentKind(category)].label;

function Logo({ source, category }: { source: LogoSource; category: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Placeholder category={category} />;
  return (
    // oxlint-disable-next-line nextjs/no-img-element -- hotlink to the Brandfetch CDN, next/image is forbidden by its terms
    <img
      src={`https://cdn.brandfetch.io/${source.type}/${encodeURIComponent(source.value)}/w/64/h/64/fallback/404?c=${CLIENT_ID}`}
      alt=""
      width={32}
      height={32}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="size-full rounded-full bg-white object-contain p-0.5 ring-1 ring-border"
    />
  );
}

function Placeholder({ category }: { category: string }) {
  const { Icon, tone } = KINDS[instrumentKind(category)];
  return (
    <span className={cn("flex size-full items-center justify-center rounded-full", tone)}>
      <Icon className="size-4" aria-hidden />
    </span>
  );
}
