import { useTranslations } from "next-intl";
import Link from "next/link";
import type { CycleRef } from "@/lib/domain";
import { cn } from "@/lib/utils";

interface CycleLinkProps {
  cycle: CycleRef;
  href: string;
  className?: string;
  children: React.ReactNode;
}

/** The link in a table row that opens one investment cycle. */
export function CycleLink({ cycle, href, className, children }: CycleLinkProps) {
  const t = useTranslations("table");
  return (
    <Link
      href={href}
      className={cn(
        "flex w-full min-w-0 items-center gap-3 rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
      aria-label={
        cycle.cycleCount > 1
          ? t("showTransactionsCycle", { ticker: cycle.ticker, cycle: cycle.cycleIndex })
          : t("showTransactions", { ticker: cycle.ticker })
      }
    >
      {children}
    </Link>
  );
}
