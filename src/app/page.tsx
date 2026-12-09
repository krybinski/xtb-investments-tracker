import { UploadIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccountSwitcher } from "@/components/dashboard/account-switcher";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { InvestmentsSection } from "@/components/dashboard/investments-section";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { ImportedToast } from "@/components/import/imported-toast";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";
import { parseInvestmentsQuery, queryInvestments, type RawQuery } from "@/lib/portfolio/query";

export const metadata: Metadata = { title: { absolute: "Pulpit · XTB Tracker" } };

export default function DashboardPage({ searchParams }: PageProps<"/">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={null}>
        <ImportedToast />
      </Suspense>
      <Suspense
        fallback={
          <>
            <h1 className="text-2xl font-semibold tracking-tight">Pulpit</h1>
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

  if (portfolio.accounts.length === 0) return <EmptyState />;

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
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Pulpit</h1>
          {kpis.asOf && (
            <p className="text-sm text-muted-foreground">
              Stan na {formatDateTime(kpis.asOf)} (data ostatniego eksportu)
            </p>
          )}
        </div>
        <AccountSwitcher accounts={switcherAccounts} activeId={accountId} />
      </div>
      <KpiCards kpis={kpis} singleAccount={accountId !== null} />
      <InvestmentsSection page={page} showAccount={accountId === null} />
    </>
  );
}

function EmptyState() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Pulpit</h1>
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <UploadIcon className="size-8 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-medium">Nie masz jeszcze danych</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Wgraj plik wyeksportowany z platformy XTB, aby zobaczyć wpłaty, wartość portfela oraz
            zysk i stratę swoich inwestycji.
          </p>
          <Link href="/import" className={buttonVariants()}>
            Wgraj plik z XTB
          </Link>
        </CardContent>
      </Card>
    </>
  );
}
