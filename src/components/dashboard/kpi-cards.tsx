"use client";

import { useTranslations } from "next-intl";
import { InfoHint } from "@/components/common/info-hint";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import { Card, CardContent } from "@/components/ui/card";
import { useFormat } from "@/i18n/hooks";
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
        <div className="text-xl font-semibold tracking-tight sm:text-2xl">{children}</div>
      </CardContent>
    </Card>
  );
}

export function KpiCards({ kpis, singleAccount }: KpiCardsProps) {
  const t = useTranslations("kpi");
  const { formatSignedPln } = useFormat();
  const { unallocated } = kpis;
  const { closedAccounts } = unallocated;
  const hasUnallocated = Number(unallocated.total) !== 0 || closedAccounts.length > 0;

  return (
    <section aria-label={t("label")} className="space-y-2">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title={t("contributions")}
          hint={
            <InfoHint label={t("contributionsHintLabel")}>
              <span>
                {singleAccount ? t("contributionsHintSingle") : t("contributionsHintAll")}
              </span>
            </InfoHint>
          }
        >
          <Money value={kpis.contributions} />
        </KpiCard>
        <KpiCard
          title={t("value")}
          hint={
            <InfoHint label={t("valueHintLabel")}>
              <span>
                {t("valueHint", {
                  cash: formatSignedPln(kpis.cash),
                  open: formatSignedPln(kpis.openValue),
                })}
              </span>
            </InfoHint>
          }
        >
          <Money value={kpis.value} />
        </KpiCard>
        <KpiCard
          title={t("profit")}
          hint={
            hasUnallocated ? (
              <InfoHint label={t("profitHintLabel")}>
                <span>{t("profitHint")}</span>
                <span>
                  {t("profitInvestments", { amount: formatSignedPln(kpis.cyclesProfit) })}
                </span>
                {Number(unallocated.interest) !== 0 && (
                  <span>
                    {t("profitInterest", { amount: formatSignedPln(unallocated.interest) })}
                  </span>
                )}
                {closedAccounts.map((a) => (
                  <span key={a.product}>
                    {t("profitClosedAccount", {
                      account: a.product,
                      amount: formatSignedPln(a.result),
                    })}
                  </span>
                ))}
                {Number(unallocated.other) !== 0 && (
                  <span>{t("profitOther", { amount: formatSignedPln(unallocated.other) })}</span>
                )}
              </InfoHint>
            ) : undefined
          }
        >
          <Money value={kpis.profit} signed />
        </KpiCard>
        <KpiCard
          title={t("return")}
          hint={
            <InfoHint label={t("returnHintLabel")}>
              <span>{t("returnHint")}</span>
            </InfoHint>
          }
        >
          <Percent value={kpis.profitPercent} />
          {kpis.xirr !== null && (
            <div className="mt-0.5 flex items-center gap-1 text-xs font-normal text-muted-foreground">
              <span>{t("xirr")}</span>
              <Percent value={kpis.xirr} />
              <span>{t("perYear")}</span>
              <InfoHint label={t("xirrHintLabel")}>
                <span>{t("xirrHint")}</span>
              </InfoHint>
            </div>
          )}
        </KpiCard>
      </div>
      {closedAccounts.map((a) => (
        <p key={a.product} className="text-xs text-muted-foreground">
          {t("closedAccountNote", { account: a.product, amount: formatSignedPln(a.result) })}
        </p>
      ))}
    </section>
  );
}
