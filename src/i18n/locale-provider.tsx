"use client";

import { NextIntlClientProvider } from "next-intl";
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  TIME_ZONE,
  readStoredLocale,
  storeLocale,
  type Locale,
} from "./config";
import { MESSAGES } from "./messages";

// The chosen language lives in localStorage, which the server cannot read. It is modelled as an external
// store: on the server (and while hydrating) its value is `null`, meaning "not known yet", and components
// wrapped in <LocaleGate> render their skeleton instead of text in a possibly wrong language.

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the language.
  const onStorage = (event: StorageEvent) => {
    if (event.key === LOCALE_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getSnapshot = (): Locale => readStoredLocale() ?? DEFAULT_LOCALE;
const getServerSnapshot = (): Locale | null => null;

function setLocale(locale: Locale) {
  storeLocale(locale);
  for (const listener of listeners) listener();
}

type LocaleContextValue = {
  locale: Locale;
  /** `false` on the server and during hydration, until the saved language has been read. */
  ready: boolean;
  setLocale: (locale: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

/** Holds the interface language (Polish by default) and keeps the `lang` attribute in step with it. */
export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const stored = useSyncExternalStore<Locale | null>(subscribe, getSnapshot, getServerSnapshot);
  const locale = stored ?? DEFAULT_LOCALE;

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo(() => ({ locale, ready: stored !== null, setLocale }), [locale, stored]);

  return (
    <LocaleContext value={value}>
      <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone={TIME_ZONE}>
        {children}
      </NextIntlClientProvider>
    </LocaleContext>
  );
}

/** The current language and a setter that also saves the choice. */
export function useLocaleSetting(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useLocaleSetting must be used inside <LocaleProvider>");
  return context;
}

/**
 * Shows `fallback` (a skeleton) until the saved language is known, then the translated `children`.
 * The children are not rendered on the server, so they mount on the client with the right language and
 * never hydrate against Polish server HTML (which caused hydration mismatches).
 */
export function LocaleGate({
  fallback,
  children,
}: {
  fallback: React.ReactNode;
  children: React.ReactNode;
}) {
  return useLocaleSetting().ready ? children : fallback;
}
