"use client";

import { useTranslations } from "next-intl";
import { InstrumentIcon } from "@/components/common/instrument-icon";
import { Money } from "@/components/common/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFormat } from "@/i18n/hooks";
import type { AssetClass, Structure } from "@/lib/portfolio/structure";
import { cn } from "@/lib/utils";

// Class colors match the fallback icons of the table (stock: sky, ETF: violet).
const CLASS_COLOR: Record<AssetClass, string> = {
  stock: "bg-sky-500",
  etf: "bg-violet-500",
  other: "bg-amber-500",
  cash: "bg-emerald-500",
};

export function StructureSection({ structure }: { structure: Structure | null }) {
  const t = useTranslations("structure");
  const { formatShare } = useFormat();
  if (!structure) return null;
  const { classes, instruments, others } = structure;

  return (
    <section aria-labelledby="structure-heading" className="space-y-3">
      <h2 id="structure-heading" className="text-lg font-semibold tracking-tight">
        {t("title")}
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("classesTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* The bar is decorative: the same numbers are in the list below. */}
            <div className="flex h-3 overflow-hidden rounded-full bg-muted" aria-hidden>
              {classes.map((c) => (
                <div
                  key={c.assetClass}
                  className={CLASS_COLOR[c.assetClass]}
                  style={{ width: `${c.share}%` }}
                />
              ))}
            </div>
            <ul className="space-y-1.5 text-sm">
              {classes.map((c) => (
                <li key={c.assetClass} className="flex items-center gap-2">
                  <span
                    className={cn("size-2.5 shrink-0 rounded-full", CLASS_COLOR[c.assetClass])}
                    aria-hidden
                  />
                  <span className="flex-1">{t(`classes.${c.assetClass}`)}</span>
                  <Money value={c.value} className="text-muted-foreground" />
                  <span className="w-14 text-right font-medium tabular-nums">
                    {formatShare(c.share)}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("instrumentsTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5 text-sm">
              {instruments.map((item) => (
                <li key={item.ticker} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <InstrumentIcon
                      ticker={item.ticker}
                      category={item.category}
                      className="size-6"
                    />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium">{item.ticker}</span>
                      <span className="ml-1.5 text-xs text-muted-foreground">
                        {item.instrumentName}
                      </span>
                    </span>
                    <Money value={item.value} className="text-muted-foreground max-sm:hidden" />
                    <span className="w-14 text-right font-medium tabular-nums">
                      {formatShare(item.share)}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div className="h-full bg-primary/70" style={{ width: `${item.share}%` }} />
                  </div>
                </li>
              ))}
              {others && (
                <li className="flex items-center gap-2 text-muted-foreground">
                  <span className="flex-1">{t("others", { count: others.count })}</span>
                  <Money value={others.value} className="max-sm:hidden" />
                  <span className="w-14 text-right font-medium tabular-nums">
                    {formatShare(others.share)}
                  </span>
                </li>
              )}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">{t("note")}</p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
