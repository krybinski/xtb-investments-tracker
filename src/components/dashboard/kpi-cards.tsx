import { InfoHint } from "@/components/common/info-hint";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import { Card, CardContent } from "@/components/ui/card";
import { formatSignedPln } from "@/lib/format";
import type { Kpis } from "@/lib/portfolio/types";

type KpiCardsProps = {
  kpis: Kpis;
  /** For a single account “deposited” is the net deposits to that account (including transfers from the main account). */
  singleAccount: boolean;
};

function KpiCard({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card size="sm">
      <CardContent className="space-y-1">
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          {title}
          {hint}
        </div>
        <div className="text-2xl font-semibold tracking-tight">{children}</div>
      </CardContent>
    </Card>
  );
}

export function KpiCards({ kpis, singleAccount }: KpiCardsProps) {
  const { unallocated } = kpis;
  const hasUnallocated = Number(unallocated.total) !== 0;

  return (
    <section aria-label="Podsumowanie portfela" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiCard
        title="Wpłacono"
        hint={
          <InfoHint label="Jak liczone są wpłaty">
            <span>
              {singleAccount
                ? "Wpłaty netto na to konto, razem z przelewami z konta głównego."
                : "Wpłaty z zewnątrz pomniejszone o wypłaty. Przelewy między Twoimi kontami się znoszą."}
            </span>
          </InfoHint>
        }
      >
        <Money value={kpis.contributions} />
      </KpiCard>
      <KpiCard
        title="Wartość portfela"
        hint={
          <InfoHint label="Jak liczona jest wartość portfela">
            <span>
              Gotówka ({formatSignedPln(kpis.cash)}) plus wartość pozycji otwartych (
              {formatSignedPln(kpis.openValue)}).
            </span>
          </InfoHint>
        }
      >
        <Money value={kpis.value} />
      </KpiCard>
      <KpiCard
        title="Zysk / strata"
        hint={
          hasUnallocated ? (
            <InfoHint label="Z czego składa się wynik">
              <span>Wynik portfela = suma wyników inwestycji + odsetki i inne pozycje.</span>
              <span>Inwestycje: {formatSignedPln(kpis.cyclesProfit)}</span>
              {Number(unallocated.interest) !== 0 && (
                <span>Odsetki od gotówki: {formatSignedPln(unallocated.interest)}</span>
              )}
              {Number(unallocated.other) !== 0 && (
                <span>Pozostałe: {formatSignedPln(unallocated.other)}</span>
              )}
            </InfoHint>
          ) : undefined
        }
      >
        <Money value={kpis.profit} signed />
      </KpiCard>
      <KpiCard
        title="Zwrot"
        hint={
          <InfoHint label="Jak liczony jest zwrot">
            <span>Zysk lub strata podzielone przez sumę wpłat.</span>
          </InfoHint>
        }
      >
        <Percent value={kpis.profitPercent} />
      </KpiCard>
    </section>
  );
}
