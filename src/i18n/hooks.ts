import { useLocale, useTranslations } from "next-intl";
import { getFormatters, type Formatters } from "@/lib/format";
import type { Msg } from "@/lib/message";
import { translateMsg } from "./translate-msg";

// Usable in client components and in non-async server components alike.

/** Number and date formatters for the current interface language. */
export function useFormat(): Formatters {
  return getFormatters(useLocale());
}

/** Translator of messages the server returned as a key plus values. */
export function useMsg(): (message: Msg) => string {
  const t = useTranslations("serverMessages");
  // Keys arrive from the server as plain strings, so the typed key check cannot apply here.
  return (message) => translateMsg(t as unknown as Parameters<typeof translateMsg>[0], message);
}
