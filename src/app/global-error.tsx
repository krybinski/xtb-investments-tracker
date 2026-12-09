"use client";

import { DEFAULT_LOCALE, readStoredLocale } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";

/**
 * Last resort when the root layout itself fails. Renders its own document, outside the providers, so it reads
 * the saved language directly and shows plain, unstyled text.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  const locale = readStoredLocale() ?? DEFAULT_LOCALE;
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
