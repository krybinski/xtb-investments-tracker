"use client";

import { DEFAULT_LOCALE, LOCALE_COOKIE, toLocale, type Locale } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";

function readLocale(): Locale {
  if (typeof document === "undefined") return DEFAULT_LOCALE;
  const prefix = `${LOCALE_COOKIE}=`;
  const cookie = document.cookie.split("; ").find((c) => c.startsWith(prefix));
  return toLocale(cookie?.slice(prefix.length));
}

/**
 * Last resort when the root layout itself fails. Renders its own document, outside the providers, so it reads
 * the language cookie directly and shows plain, unstyled text.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  const locale = readLocale();
  const t = MESSAGES[locale].errors;

  return (
    <html lang={locale}>
      <body
        style={{ fontFamily: "system-ui, sans-serif", padding: "4rem 1rem", textAlign: "center" }}
      >
        <h1>{t.title}</h1>
        <p>{t.globalMessage}</p>
        <button type="button" onClick={() => retry()}>
          {t.retry}
        </button>
      </body>
    </html>
  );
}
