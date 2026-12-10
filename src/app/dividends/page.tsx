import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardEmptyState } from "@/components/dashboard/dashboard-header";
import { DividendsSkeleton } from "@/components/dividends/dividends-skeleton";
import { DividendsView } from "@/components/dividends/dividends-view";
import { buildDividends } from "@/lib/portfolio/dividends";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";

export const metadata: Metadata = { title: "Dividends" };

// The root layout reads the language cookie before it renders anything, so this segment is always rendered at
// request time and cannot take part in instant-navigation validation.
export const instant = false;

export default function DividendsPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<DividendsSkeleton />}>
        <Dividends />
      </Suspense>
    </div>
  );
}

async function Dividends() {
  // Opt out of the static shell BEFORE getPortfolio(), so the database query does not run during `next build`.
  await connection();
  const portfolio = await getPortfolio();

  if (portfolio.accounts.length === 0) return <DashboardEmptyState />;

  return <DividendsView dividends={buildDividends(portfolio.dividends)} />;
}
