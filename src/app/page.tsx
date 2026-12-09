import { Suspense } from "react";
import { AccountSwitcher } from "@/components/dashboard/account-switcher";
import { DashboardEmptyState, DashboardTitle } from "@/components/dashboard/dashboard-header";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { InvestmentsSection } from "@/components/dashboard/investments-section";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { PerformanceSection } from "@/components/dashboard/performance-section";
import { ImportedToast } from "@/components/import/imported-toast";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";
import { buildPerformance } from "@/lib/portfolio/performance";
import { parseInvestmentsQuery, queryInvestments, type RawQuery } from "@/lib/portfolio/query";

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
  const raw: RawQuery = {
    account: first(params.account),
    status: first(params.status),
    q: first(params.q),
    page: first(params.page),
    size: first(params.size),
    sort: first(params.sort),
    dir: first(params.dir),
  };
  const portfolio = await getPortfolio();

  if (portfolio.accounts.length === 0) return <DashboardEmptyState />;

  const query = parseInvestmentsQuery(raw);
  // An unknown account id from the URL is treated as “all accounts”.
  const accountId = portfolio.accounts.some((a) => a.id === query.accountId)
    ? query.accountId
    : null;
  const page = queryInvestments(portfolio.cycles, { ...query, accountId });
  const kpis = accountId === null ? portfolio.kpis.all : portfolio.kpis.byAccount[accountId];
  // The main (pass-through) account has no investments of its own, so we do not add it to the switcher.
  const switcherAccounts = portfolio.accounts.filter((a) =>
    portfolio.cycles.some((c) => c.accountId === a.id),
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DashboardTitle asOf={kpis.asOf} />
        <AccountSwitcher accounts={switcherAccounts} activeId={accountId} />
      </div>
      <KpiCards kpis={kpis} singleAccount={accountId !== null} />
      <PerformanceSection
        performance={buildPerformance(
          accountId === null
            ? portfolio.cycles
            : portfolio.cycles.filter((c) => c.accountId === accountId),
        )}
      />
      <InvestmentsSection page={page} showAccount={accountId === null} />
    </>
  );
}
