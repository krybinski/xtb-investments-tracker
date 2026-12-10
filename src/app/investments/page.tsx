import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { PageTitle } from "@/components/common/headings";
import { DashboardEmptyState } from "@/components/dashboard/dashboard-header";
import { InvestmentsSection } from "@/components/dashboard/investments-section";
import { InvestmentsSkeleton } from "@/components/dashboard/investments-skeleton";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";
import { queryInvestments } from "@/lib/portfolio/query";
import { loadInvestmentsParams } from "@/lib/portfolio/search-params";

export const metadata: Metadata = { title: "Investments" };

// The root layout reads the language cookie before it renders anything, so this segment is always rendered at
// request time and cannot take part in instant-navigation validation.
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

function Title() {
  const t = useTranslations("investments");
  return <PageTitle>{t("title")}</PageTitle>;
}

async function Investments({ searchParams }: { searchParams: Promise<SearchParams> }) {
  // Reading searchParams is deliberately before getPortfolio(): this keeps the database query out of
  // the static shell, so it does not run during `next build`.
  const query = await loadInvestmentsParams(searchParams);
  const portfolio = await getPortfolio();

  if (portfolio.accounts.length === 0) return <DashboardEmptyState />;

  return (
    <>
      <Title />
      <InvestmentsSection
        query={query}
        page={queryInvestments(portfolio.cycles, query)}
        showAccount={portfolio.accounts.length > 1}
      />
    </>
  );
}
