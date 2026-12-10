import { useTranslations } from "next-intl";
import { FigureCard } from "@/components/common/figure-card";
import { InfoHint } from "@/components/common/info-hint";
import { Money } from "@/components/common/money";
import { Percent } from "@/components/common/percent";
import { useFormat } from "@/i18n/hooks";
import type { Kpis } from "@/lib/portfolio/types";

export function KpiCards({ kpis }: { kpis: Kpis }) {
  const t = useTranslations("kpi");
  const { formatSignedPln } = useFormat();
  const { unallocated } = kpis;
  const { closedAccounts } = unallocated;
  const hasUnallocated = Number(unallocated.total) !== 0 || closedAccounts.length > 0;

  return (
    <section aria-label={t("label")} className="space-y-2">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <FigureCard
          title={t("contributions")}
          hint={
            <InfoHint label={t("contributionsHintLabel")}>
              <span>{t("contributionsHint")}</span>
            </InfoHint>
          }
        >
          <Money value={kpis.contributions} />
        </FigureCard>
        <FigureCard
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
        </FigureCard>
        <FigureCard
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
        </FigureCard>
        <FigureCard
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
        </FigureCard>
      </div>
      {closedAccounts.map((a) => (
        <p key={a.product} className="text-xs text-muted-foreground">
          {t("closedAccountNote", { account: a.product, amount: formatSignedPln(a.result) })}
        </p>
      ))}
    </section>
  );
}
