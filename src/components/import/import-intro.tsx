import { useTranslations } from "next-intl";
import { PageTitle } from "@/components/common/headings";

export function ImportIntro() {
  const t = useTranslations("import");
  return (
    <div className="space-y-1">
      <PageTitle>{t("title")}</PageTitle>
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
    </div>
  );
}
