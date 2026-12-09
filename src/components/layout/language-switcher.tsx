"use client";

import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LOCALES, isLocale } from "@/i18n/config";
import { useLocaleSetting } from "@/i18n/locale-provider";

export function LanguageSwitcher() {
  const t = useTranslations("language");
  const { locale, setLocale } = useLocaleSetting();
  // Language names are written in their own language, so they stay the same in every interface language.
  const items = LOCALES.map((value) => ({ value, label: t(`names.${value}`) }));

  return (
    <Select
      items={items}
      value={locale}
      onValueChange={(value) => {
        if (isLocale(value)) setLocale(value);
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
