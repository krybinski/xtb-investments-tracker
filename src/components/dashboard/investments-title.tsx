"use client";

import { useTranslations } from "next-intl";

export function InvestmentsTitle() {
  const t = useTranslations("investments");
  return <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>;
}
