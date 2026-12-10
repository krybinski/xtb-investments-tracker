"use client";

import { UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useFormat } from "@/i18n/hooks";

/** The page heading with the valuation date (hidden while the data is still loading). */
export function DashboardTitle({ asOf }: { asOf: Date | null }) {
  const t = useTranslations("dashboard");
  const { formatDateTime } = useFormat();
  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      {asOf && (
        <p className="text-sm text-muted-foreground">
          {t("asOf", { date: formatDateTime(asOf) })} ·{" "}
          <Link href="/import" className="font-medium text-foreground underline underline-offset-4">
            {t("update")}
          </Link>
        </p>
      )}
    </div>
  );
}

export function DashboardEmptyState() {
  const t = useTranslations("dashboard");
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <UploadIcon className="size-8 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-medium">{t("emptyTitle")}</h2>
          <p className="max-w-md text-sm text-muted-foreground">{t("emptyText")}</p>
          <Link href="/import" className={buttonVariants()}>
            {t("emptyCta")}
          </Link>
        </CardContent>
      </Card>
    </>
  );
}
