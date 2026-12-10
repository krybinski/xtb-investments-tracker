import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { CycleDetails } from "@/components/dashboard/cycle-details";
import { CycleSkeleton } from "@/components/dashboard/cycle-skeleton";
import { decodeTicker, findCycle } from "@/lib/portfolio/cycle-route";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";
import { loadInvestmentsParams, serializeInvestmentsParams } from "@/lib/portfolio/search-params";
import { ROUTES } from "@/lib/routes";

// The root layout reads the language cookie before it renders anything, so this segment is always rendered at
// request time and cannot take part in instant-navigation validation.
export const instant = false;

type Props = PageProps<"/investments/[accountId]/[ticker]/[cycle]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ticker } = await params;
  return { title: decodeTicker(ticker) };
}

export default function CyclePage({ params, searchParams }: Props) {
  // `params` and database queries are runtime data, so they must be behind the Suspense boundary (Cache Components).
  return (
    <Suspense fallback={<CycleSkeleton />}>
      <Cycle params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Cycle({
  params,
  searchParams,
}: Pick<Props, "params"> & { searchParams: Promise<SearchParams> }) {
  // Reading params is deliberately before getPortfolio(): this keeps the database query out of
  // the static shell, so it does not run during `next build`.
  const route = await params;
  // The list's state travels in the URL, so going back restores it.
  const query = await loadInvestmentsParams(searchParams);
  const portfolio = await getPortfolio();
  const cycle = findCycle(portfolio.cycles, route);
  if (!cycle) notFound();
  const backHref = `${ROUTES.investments}${serializeInvestmentsParams(query)}`;
  return <CycleDetails cycle={cycle} backHref={backHref} />;
}
