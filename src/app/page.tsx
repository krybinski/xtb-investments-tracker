import { Suspense } from "react";
import { DashboardEmptyState, DashboardTitle } from "@/components/dashboard/dashboard-header";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { HistorySection } from "@/components/dashboard/history-section";
import { InvestmentsLink } from "@/components/dashboard/investments-link";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { OpenPositionsSection } from "@/components/dashboard/open-positions";
import { PerformanceSection } from "@/components/dashboard/performance-section";
import { ImportedToast } from "@/components/import/imported-toast";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";
import { buildOpenPositions } from "@/lib/portfolio/open-positions";
import { buildPerformance } from "@/lib/portfolio/performance";
import { parseInvestmentsQuery, type RawQuery } from "@/lib/portfolio/query";

// The root layout renders the page only after the language saved in the browser is known, so on the server this
// segment is intentionally not rendered and cannot take part in instant-navigation validation.
export const instant = false;

export default function DashboardPage({ searchParams }: PageProps<"/">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={null}>
        <ImportedToast />
      </Suspense>
      <Suspense
        fallback={
          <>
            <DashboardTitle asOf={null} />
            <DashboardSkeleton />
          </>
        }
      >
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function Dashboard({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  // Reading searchParams is deliberately before getPortfolio(): this keeps the database query out of
  // the static shell, so it does not run during `next build`.
  const params = await searchParams;
  const raw: RawQuery = { account: first(params.account) };
  const portfolio = await getPortfolio();

  if (portfolio.accounts.length === 0) return <DashboardEmptyState />;

  const query = parseInvestmentsQuery(raw);
  // An unknown account id from the URL is treated as “all accounts”.
  const accountId = portfolio.accounts.some((a) => a.id === query.accountId)
    ? query.accountId
    : null;
  const scopeCycles =
    accountId === null
      ? portfolio.cycles
      : portfolio.cycles.filter((c) => c.accountId === accountId);
  const kpis = accountId === null ? portfolio.kpis.all : portfolio.kpis.byAccount[accountId];

  return (
    <>
      <DashboardTitle asOf={kpis.asOf} />
      <KpiCards kpis={kpis} singleAccount={accountId !== null} />
      <OpenPositionsSection
        // A new account starts with the list collapsed.
        key={accountId ?? "all"}
        open={buildOpenPositions(scopeCycles)}
        showAccount={accountId === null && portfolio.accounts.length > 1}
      />
      <PerformanceSection performance={buildPerformance(scopeCycles)} />
      <HistorySection
        points={accountId === null ? portfolio.history.all : portfolio.history.byAccount[accountId]}
      />
      <InvestmentsLink accountId={accountId} />
    </>
  );
}
