"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { setLocale } from "@/actions/locale";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LOCALES, isLocale } from "@/i18n/config";

export function LanguageSwitcher() {
  const t = useTranslations("language");
  const locale = useLocale();
  const [, startTransition] = useTransition();
  // Language names are written in their own language, so they stay the same in every interface language.
  const items = LOCALES.map((value) => ({ value, label: t(`names.${value}`) }));

  return (
    <Select
      items={items}
      value={locale}
      onValueChange={(value) => {
        if (isLocale(value)) startTransition(() => setLocale(value));
      }}
    >
      <SelectTrigger size="sm" aria-label={t("label")} className="min-w-24 sm:min-w-28">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
