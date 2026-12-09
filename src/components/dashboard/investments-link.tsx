"use client";

import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** Link from the dashboard to the investments list, keeping the selected account. */
export function InvestmentsLink({ accountId }: { accountId: number | null }) {
  const t = useTranslations("dashboard");
  return (
    <div className="flex justify-end">
      <Link
        href={accountId === null ? "/investments" : `/investments?account=${accountId}`}
        className={buttonVariants({ variant: "outline" })}
      >
        {t("allInvestments")}
        <ArrowRightIcon aria-hidden data-icon="inline-end" />
      </Link>
    </div>
  );
}
