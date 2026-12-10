import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardEmptyState } from "@/components/dashboard/dashboard-header";
import { DividendsSkeleton } from "@/components/dividends/dividends-skeleton";
import { DividendsView } from "@/components/dividends/dividends-view";
import { buildDividends } from "@/lib/portfolio/dividends";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";
import { parseInvestmentsQuery } from "@/lib/portfolio/query";

export const metadata: Metadata = { title: "Dividends" };

// The root layout renders the page only after the language saved in the browser is known, so on the server this
// segment is intentionally not rendered and cannot take part in instant-navigation validation.
export const instant = false;

export default function DividendsPage({ searchParams }: PageProps<"/dividends">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<DividendsSkeleton />}>
        <Dividends searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function Dividends({ searchParams }: Pick<PageProps<"/dividends">, "searchParams">) {
  // Reading searchParams is deliberately before getPortfolio(): this keeps the database query out of
  // the static shell, so it does not run during `next build`.
  const params = await searchParams;
  const portfolio = await getPortfolio();

  if (portfolio.accounts.length === 0) return <DashboardEmptyState />;

  const query = parseInvestmentsQuery({ account: first(params.account) });
  // An unknown account id from the URL is treated as “all accounts”.
  const accountId = portfolio.accounts.some((a) => a.id === query.accountId)
    ? query.accountId
    : null;
  const scope =
    accountId === null
      ? portfolio.dividends
      : portfolio.dividends.filter((d) => d.accountId === accountId);

  return <DividendsView dividends={buildDividends(scope)} />;
}
