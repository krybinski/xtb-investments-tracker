import { UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { PageTitle } from "@/components/common/headings";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useFormat } from "@/i18n/hooks";
import { ROUTES } from "@/lib/routes";

/** The page heading with the valuation date (hidden while the data is still loading). */
export function DashboardTitle({ asOf }: { asOf: Date | null }) {
  const t = useTranslations("dashboard");
  const { formatDateTime } = useFormat();
  return (
    <div className="space-y-1">
      <PageTitle>{t("title")}</PageTitle>
      {asOf && (
        <p className="text-sm text-muted-foreground">
          {t("asOf", { date: formatDateTime(asOf) })} ·{" "}
          <Link
            href={ROUTES.import}
            className="font-medium text-foreground underline underline-offset-4"
          >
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
      <PageTitle>{t("title")}</PageTitle>
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <UploadIcon className="size-8 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-medium">{t("emptyTitle")}</h2>
          <p className="max-w-md text-sm text-muted-foreground">{t("emptyText")}</p>
          <Link href={ROUTES.import} className={buttonVariants()}>
            {t("emptyCta")}
          </Link>
        </CardContent>
      </Card>
    </>
  );
}
