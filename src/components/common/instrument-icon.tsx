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

// Publiczny identyfikator klienta Brandfetch (darmowy, z developers.brandfetch.com). Bez niego pokazujemy
// tylko ikony zastępcze.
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
 * Okrągła ikona instrumentu: logo spółki z Brandfetch, a gdy go nie ma (brak klucza, giełda poza USA, brak logo
 * w serwisie), ikona zastępcza według rodzaju: akcja, ETF albo inny instrument.
 *
 * Logo musi być podlinkowane bezpośrednio z CDN (regulamin Brandfetch zabrania cache'owania i proxy), więc
 * zwykły <img>, a nie next/image. `fallback/404` zwraca błąd zamiast własnej grafiki, żeby `onError` mógł
 * podstawić naszą ikonę.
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
        // `key` zeruje stan błędu przy zmianie instrumentu.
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
    // oxlint-disable-next-line nextjs/no-img-element -- hotlink do CDN Brandfetch, next/image zabroniony regulaminem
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
