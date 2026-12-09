"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback } from "react";
import { getFormatters, type Formatters } from "@/lib/format";
import type { Msg } from "@/lib/message";

/** Number and date formatters for the current interface language. */
export function useFormat(): Formatters {
  return getFormatters(useLocale());
}

/**
 * Translates a message the server returned as a key plus values (`serverMessages` namespace).
 * The `issues` value (`number:amount;missing:ticker`) is expanded into readable text first.
 */
export function useMsg(): (message: Msg) => string {
  const typed = useTranslations("serverMessages");
  // Keys arrive from the server as plain strings, so the typed key check cannot apply here.
  const t = typed as unknown as (key: string, values?: Record<string, unknown>) => string;
  return useCallback(
    (message) => {
      const values = { ...message.values };
      if (typeof values.issues === "string") {
        values.issues = values.issues
          .split(";")
          .map((issue) => {
            const [problem = "", field = ""] = issue.split(":");
            return t(`issues.${problem}`, { field: t(`fields.${field}`) });
          })
          .join(", ");
      }
      return t(message.key, values);
    },
    [t],
  );
}
