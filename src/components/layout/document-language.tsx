"use client";

import { useLocale } from "next-intl";
import { useEffect } from "react";

/**
 * Keeps `<html lang>` in step with the chosen language. The <html> element is part of the static shell, which
 * is rendered before the cookie is known.
 */
export function DocumentLanguage() {
  const locale = useLocale();
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
