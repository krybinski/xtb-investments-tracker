import { connection } from "next/server";
import { Suspense } from "react";
import { AllocationChart } from "@/components/dashboard/allocation-chart";
import { DashboardEmptyState, DashboardTitle } from "@/components/dashboard/dashboard-header";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { HistorySection } from "@/components/dashboard/history-section";
import { InvestmentsLink } from "@/components/dashboard/investments-link";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { OpenPositionsSection } from "@/components/dashboard/open-positions";
import { PerformanceSection } from "@/components/dashboard/performance-section";
import { ImportedToast } from "@/components/import/imported-toast";
import { buildAllocation } from "@/lib/portfolio/allocation";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";
import { buildOpenPositions } from "@/lib/portfolio/open-positions";
import { buildPerformance } from "@/lib/portfolio/performance";

// The root layout reads the language cookie before it renders anything, so this segment is always rendered at
// request time and cannot take part in instant-navigation validation.
export const instant = false;

export default function DashboardPage() {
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
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  // Opt out of the static shell BEFORE getPortfolio(), so the database query does not run during `next build`.
  await connection();
  const portfolio = await getPortfolio();

  if (portfolio.accounts.length === 0) return <DashboardEmptyState />;

  const open = buildOpenPositions(portfolio.cycles);
  const allocation = buildAllocation(open);

  return (
    <>
      <DashboardTitle asOf={portfolio.kpis.asOf} />
      <KpiCards kpis={portfolio.kpis} />
      {allocation.length > 0 && <AllocationChart items={allocation} total={open.total.value} />}
      <OpenPositionsSection open={open} showAccount={portfolio.accounts.length > 1} />
      <PerformanceSection performance={buildPerformance(portfolio.cycles)} />
      <HistorySection points={portfolio.history} />
      <InvestmentsLink />
    </>
  );
}
