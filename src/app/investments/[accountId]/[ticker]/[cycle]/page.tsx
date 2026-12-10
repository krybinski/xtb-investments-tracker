import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CycleDetails } from "@/components/dashboard/cycle-details";
import { CycleSkeleton } from "@/components/dashboard/cycle-skeleton";
import { decodeTicker, findCycle } from "@/lib/portfolio/cycle-route";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";

// The root layout renders the page only after the language saved in the browser is known, so on the server this
// segment is intentionally not rendered and cannot take part in instant-navigation validation.
export const instant = false;

type Props = PageProps<"/investments/[accountId]/[ticker]/[cycle]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ticker } = await params;
  return { title: decodeTicker(ticker) };
}

export default function CyclePage({ params }: Props) {
  // `params` and database queries are runtime data, so they must be behind the Suspense boundary (Cache Components).
  return (
    <Suspense fallback={<CycleSkeleton />}>
      <Cycle params={params} />
    </Suspense>
  );
}

async function Cycle({ params }: Pick<Props, "params">) {
  // Reading params is deliberately before getPortfolio(): this keeps the database query out of
  // the static shell, so it does not run during `next build`.
  const route = await params;
  const portfolio = await getPortfolio();
  const cycle = findCycle(portfolio.cycles, route);
  if (!cycle) notFound();
  return <CycleDetails cycle={cycle} />;
}
