"use client";

import { ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { InfoHint } from "@/components/common/info-hint";
import { InstrumentIcon } from "@/components/common/instrument-icon";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cyclePath } from "@/lib/portfolio/cycle-route";
import type { OpenPosition, OpenPositions } from "@/lib/portfolio/open-positions";

/** How many positions are listed before “show all”. */
const TOP_POSITIONS = 10;

type OpenPositionsSectionProps = {
  open: OpenPositions;
  /** In the all-accounts view each row gets a badge with the account name. */
  showAccount: boolean;
};

export function OpenPositionsSection({ open, showAccount }: OpenPositionsSectionProps) {
  const t = useTranslations("openPositions");
  const columns = useTranslations("table");
  const [all, setAll] = useState(false);
  const { positions, total } = open;
  const listed = all ? positions : positions.slice(0, TOP_POSITIONS);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          <h2>{t("title")}</h2>
          <InfoHint label={t("hintLabel")}>
            <span>{t("hint")}</span>
          </InfoHint>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {positions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{columns("instrument")}</TableHead>
                <TableHead className="text-right max-md:hidden">{columns("invested")}</TableHead>
                <TableHead className="text-right">{columns("value")}</TableHead>
                <TableHead className="text-right max-sm:hidden">{columns("profit")}</TableHead>
                <TableHead className="text-right max-sm:hidden">%</TableHead>
                {/* Room for the chevron that marks a row as clickable. */}
                <TableHead aria-hidden className="w-6 px-0 max-sm:hidden" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {listed.map((position) => (
                <PositionRow key={position.id} position={position} showAccount={showAccount} />
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>{t("total", { count: positions.length })}</TableCell>
                <TableCell className="text-right max-md:hidden">
                  <Money value={total.invested} />
                </TableCell>
                <TableCell className="text-right">
                  <Money value={total.value} />
                  <UnderValue profit={total.profit} percent={total.profitPercent} />
                </TableCell>
                <TableCell className="text-right max-sm:hidden">
                  <Money value={total.profit} signed />
                </TableCell>
                <TableCell className="text-right max-sm:hidden">
                  <Percent value={total.profitPercent} />
                </TableCell>
                <TableCell aria-hidden className="px-0 max-sm:hidden" />
              </TableRow>
            </TableFooter>
          </Table>
        )}
        {positions.length > TOP_POSITIONS && (
          <Button variant="ghost" size="sm" aria-expanded={all} onClick={() => setAll((v) => !v)}>
            {all ? t("showTop") : t("showAll", { count: positions.length })}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

/** On phones the profit columns are hidden, so the profit and percent move under the value. */
function UnderValue({ profit, percent }: { profit: string; percent: number | null }) {
  const t = useTranslations("table");
  return (
    <div className="text-xs font-normal sm:hidden">
      <span className="sr-only">{t("profit")}: </span>
      <Money value={profit} signed />
      <div>
        <Percent value={percent} />
      </div>
    </div>
  );
}

function PositionRow({ position, showAccount }: { position: OpenPosition; showAccount: boolean }) {
  const t = useTranslations("table");
  const router = useRouter();
  // The selected account stays selected on the cycle's page and after going back from it.
  const search = useSearchParams().toString();
  const href = search ? `${cyclePath(position)}?${search}` : cyclePath(position);

  const openFromRow = (event: React.MouseEvent) => {
    // The link handles its own clicks.
    if (event.target instanceof Element && event.target.closest("a")) return;
    if (event.metaKey || event.ctrlKey) window.open(href, "_blank", "noopener");
    else router.push(href);
  };

  return (
    // The link in the first column opens by keyboard; clicking anywhere on the row is a convenience for the mouse.
    <TableRow className="cursor-pointer" onClick={openFromRow}>
      <TableCell className="w-full max-w-0">
        <Link
          href={href}
          className="flex w-full min-w-0 items-center gap-3 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={
            position.cycleCount > 1
              ? t("showTransactionsCycle", {
                  ticker: position.ticker,
                  cycle: position.cycleIndex,
                })
              : t("showTransactions", { ticker: position.ticker })
          }
        >
          <InstrumentIcon
            ticker={position.ticker}
            category={position.category}
            className="max-[360px]:hidden"
          />
          <span className="flex min-w-0 flex-col">
            <span className="flex flex-wrap items-center gap-x-1.5 font-medium">
              {position.ticker}
              {position.cycleCount > 1 && (
                <span className="text-xs font-normal text-muted-foreground">
                  {t("cycle", { n: position.cycleIndex })}
                </span>
              )}
              {showAccount && (
                <Badge variant="outline" className="font-normal">
                  {position.accountProduct}
                </Badge>
              )}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {position.instrumentName}
            </span>
          </span>
        </Link>
      </TableCell>
      <TableCell className="text-right max-md:hidden">
        <Money value={position.invested} />
      </TableCell>
      <TableCell className="text-right">
        <Money value={position.value} />
        <UnderValue profit={position.profit} percent={position.profitPercent} />
      </TableCell>
      <TableCell className="text-right font-medium max-sm:hidden">
        <Money value={position.profit} signed />
      </TableCell>
      <TableCell className="text-right max-sm:hidden">
        <Percent value={position.profitPercent} />
      </TableCell>
      <TableCell aria-hidden className="px-0 max-sm:hidden">
        <ChevronRightIcon className="size-4 text-muted-foreground" />
      </TableCell>
    </TableRow>
  );
}
