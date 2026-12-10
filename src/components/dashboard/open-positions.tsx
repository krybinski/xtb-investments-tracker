import { ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { ClickableRow } from "@/components/common/clickable-row";
import { CycleLink } from "@/components/common/cycle-link";
import { InfoHint } from "@/components/common/info-hint";
import { InstrumentIcon } from "@/components/common/instrument-icon";
import { InstrumentName } from "@/components/common/instrument-name";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import { ShowMore, ShowMoreExtra, ShowMoreToggle } from "@/components/common/show-more";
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

interface OpenPositionsSectionProps {
  open: OpenPositions;
  /** Rows of several accounts are mixed, so each gets a badge with the account name. */
  showAccount: boolean;
}

export function OpenPositionsSection({ open, showAccount }: OpenPositionsSectionProps) {
  const t = useTranslations("openPositions");
  const columns = useTranslations("table");
  const { positions, total } = open;
  const row = (position: OpenPosition) => (
    <PositionRow key={position.id} position={position} showAccount={showAccount} />
  );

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
        <ShowMore>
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
                {positions.slice(0, TOP_POSITIONS).map(row)}
                <ShowMoreExtra>{positions.slice(TOP_POSITIONS).map(row)}</ShowMoreExtra>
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
            <ShowMoreToggle
              showAll={t("showAll", { count: positions.length })}
              showTop={t("showTop")}
            />
          )}
        </ShowMore>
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
  const href = cyclePath(position);

  return (
    <ClickableRow href={href}>
      <TableCell className="w-full max-w-0">
        <CycleLink cycle={position} href={href}>
          <InstrumentIcon
            ticker={position.ticker}
            category={position.category}
            className="max-[360px]:hidden"
          />
          <InstrumentName
            ticker={position.ticker}
            name={position.instrumentName}
            cycleLabel={
              position.cycleCount > 1 ? t("cycle", { n: position.cycleIndex }) : undefined
            }
            accountProduct={showAccount ? position.accountProduct : undefined}
          />
        </CycleLink>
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
    </ClickableRow>
  );
}
