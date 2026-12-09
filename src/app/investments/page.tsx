import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardEmptyState } from "@/components/dashboard/dashboard-header";
import { InvestmentsSection } from "@/components/dashboard/investments-section";
import { InvestmentsSkeleton } from "@/components/dashboard/investments-skeleton";
import { InvestmentsTitle } from "@/components/dashboard/investments-title";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";
import { parseInvestmentsQuery, queryInvestments, type RawQuery } from "@/lib/portfolio/query";

export const metadata: Metadata = { title: "Investments" };

// The root layout renders the page only after the language saved in the browser is known, so on the server this
// segment is intentionally not rendered and cannot take part in instant-navigation validation.
export const instant = false;

export default function InvestmentsPage({ searchParams }: PageProps<"/investments">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<InvestmentsSkeleton />}>
        <Investments searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function Investments({ searchParams }: Pick<PageProps<"/investments">, "searchParams">) {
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

  return (
    <>
      <InvestmentsTitle />
      <InvestmentsSection page={page} showAccount={accountId === null} />
    </>
  );
}
