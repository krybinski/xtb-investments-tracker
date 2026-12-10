import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ROUTES } from "@/lib/routes";

/** Link from the dashboard to the investments list. */
export function InvestmentsLink() {
  const t = useTranslations("dashboard");
  return (
    <div className="flex justify-end">
      <Link href={ROUTES.investments} className={buttonVariants({ variant: "outline" })}>
        {t("allInvestments")}
        <ArrowRightIcon aria-hidden data-icon="inline-end" />
      </Link>
    </div>
  );
}
