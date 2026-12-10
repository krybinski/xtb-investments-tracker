import { useTranslations } from "next-intl";
import { NotFoundMessage } from "@/components/common/not-found-message";
import { ROUTES } from "@/lib/routes";

export default function CycleNotFound() {
  const t = useTranslations("errors");
  return (
    <NotFoundMessage
      title={t("cycleNotFoundTitle")}
      text={t("cycleNotFoundText")}
      href={ROUTES.investments}
      action={t("backToInvestments")}
    />
  );
}
