"use client";

import { usePathname } from "next/navigation";
import { createContext, use, useMemo, useTransition, type TransitionStartFunction } from "react";
import { DashboardTitle } from "@/components/dashboard/dashboard-header";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { InvestmentsSkeleton } from "@/components/dashboard/investments-skeleton";
import { DividendsSkeleton } from "@/components/dividends/dividends-skeleton";

type AccountTransition = { isPending: boolean; startTransition: TransitionStartFunction };

const AccountTransitionContext = createContext<AccountTransition | null>(null);

/**
 * One transition for switching accounts, shared by the header's selector (which starts it) and the page content
 * (which shows a skeleton while the server renders the data of the new account).
 */
export function AccountTransitionProvider({ children }: { children: React.ReactNode }) {
  const [isPending, startTransition] = useTransition();
  const value = useMemo(() => ({ isPending, startTransition }), [isPending]);
  return <AccountTransitionContext value={value}>{children}</AccountTransitionContext>;
}

export function useAccountTransition() {
  const context = use(AccountTransitionContext);
  if (!context) {
    throw new Error("useAccountTransition must be used inside <AccountTransitionProvider>");
  }
  return context;
}

/** Page content, replaced by a skeleton while the account is being switched. */
export function AccountContent({ children }: { children: React.ReactNode }) {
  const { isPending } = useAccountTransition();
  return (
    <>
      {isPending && <AccountSkeleton />}
      {/* Hidden, not unmounted: client state (e.g. the chart's range) survives the switch. */}
      <div hidden={isPending}>{children}</div>
    </>
  );
}

// Rendered only while pending, so `usePathname` never runs during prerendering (see /import/[id]).
function AccountSkeleton() {
  // The selector is available on the dashboard, the investments list and the dividends.
  const pathname = usePathname();
  if (pathname === "/investments") return <InvestmentsSkeleton />;
  if (pathname === "/dividends") return <DividendsSkeleton />;
  return (
    <div className="space-y-6">
      <DashboardTitle asOf={null} />
      <DashboardSkeleton />
    </div>
  );
}
