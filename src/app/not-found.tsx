import { useTranslations } from "next-intl";
import { NotFoundMessage } from "@/components/common/not-found-message";
import { ROUTES } from "@/lib/routes";

export default function NotFound() {
  const t = useTranslations("errors");
  return (
    <NotFoundMessage
      title={t("notFoundTitle")}
      text={t("notFoundText")}
      href={ROUTES.dashboard}
      action={t("backToDashboard")}
    />
  );
}
