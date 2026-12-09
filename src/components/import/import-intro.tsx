"use client";

import { useTranslations } from "next-intl";

export function ImportIntro() {
  const t = useTranslations("import");
  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
    </div>
  );
}
