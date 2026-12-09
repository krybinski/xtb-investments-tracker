"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function ImportNotFound() {
  const t = useTranslations("errors");
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-xl font-semibold">{t("importNotFoundTitle")}</h1>
      <p className="text-sm text-muted-foreground">{t("importNotFoundText")}</p>
      <Link href="/import" className={buttonVariants()}>
        {t("backToImport")}
      </Link>
    </div>
  );
}
