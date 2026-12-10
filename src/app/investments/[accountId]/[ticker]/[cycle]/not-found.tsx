"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function CycleNotFound() {
  const t = useTranslations("errors");
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-xl font-semibold">{t("cycleNotFoundTitle")}</h1>
      <p className="text-sm text-muted-foreground">{t("cycleNotFoundText")}</p>
      <Link href="/investments" className={buttonVariants()}>
        {t("backToInvestments")}
      </Link>
    </div>
  );
}
