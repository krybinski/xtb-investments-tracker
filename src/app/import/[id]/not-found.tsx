import { useTranslations } from "next-intl";
import { NotFoundMessage } from "@/components/common/not-found-message";
import { ROUTES } from "@/lib/routes";

export default function ImportNotFound() {
  const t = useTranslations("errors");
  return (
    <NotFoundMessage
      title={t("importNotFoundTitle")}
      text={t("importNotFoundText")}
      href={ROUTES.import}
      action={t("backToImport")}
    />
  );
}
