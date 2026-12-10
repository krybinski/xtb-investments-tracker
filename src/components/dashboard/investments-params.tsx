"use client";

import { useQueryStates } from "nuqs";
import { createContext, use, useEffect, useRef, useTransition } from "react";
import { investmentsParsers } from "@/lib/portfolio/search-params";
import { parseStoredSettings, type TableSettings } from "@/lib/portfolio/table-settings";
import { cn } from "@/lib/utils";

export const SEARCH_DEBOUNCE_MS = 750;

const STORAGE_KEY = "xtb-tracker:investments-table";
// We remember view settings, not the search or page: those change from visit to visit.
const URL_KEYS: readonly (keyof TableSettings)[] = ["status", "size", "sort", "dir"];

function useParamsState() {
  const [isPending, startTransition] = useTransition();
  const [params, setParams] = useQueryStates(investmentsParsers, {
    // Every change renders the page again on the server.
    shallow: false,
    startTransition,
  });
  return { params, setParams, isPending };
}

type InvestmentsParams = ReturnType<typeof useParamsState>;

const InvestmentsParamsContext = createContext<InvestmentsParams | null>(null);

/**
 * The state of the investments list, kept in the URL, with one transition for all the controls: whichever of
 * them changes it, `isPending` dims the table until the new rows arrive.
 */
export function InvestmentsParamsProvider({ children }: { children: React.ReactNode }) {
  const value = useParamsState();
  usePersistedTableSettings(value);
  return <InvestmentsParamsContext value={value}>{children}</InvestmentsParamsContext>;
}

export function useInvestmentsParams() {
  const context = use(InvestmentsParamsContext);
  if (!context) {
    throw new Error("useInvestmentsParams must be used inside <InvestmentsParamsProvider>");
  }
  return context;
}

/** Frame around the table, dimmed while new rows are on their way. */
export function PendingFrame({ children }: { children: React.ReactNode }) {
  const { isPending } = useInvestmentsParams();
  return (
    <div
      className={cn("rounded-lg border transition-opacity", isPending && "opacity-50")}
      aria-busy={isPending}
    >
      {children}
    </div>
  );
}

function read(): TableSettings | null {
  try {
    return parseStoredSettings(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function write(settings: TableSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private mode or full storage: failing to remember is not an error.
  }
}

/**
 * Restores the last table settings (status filter, page size, sorting) from localStorage if
 * the URL carries none of its own, then saves every change. The URL takes precedence, so a shared
 * link always shows what it contains.
 */
function usePersistedTableSettings({ params, setParams }: InvestmentsParams) {
  const mounted = useRef(false);

  useEffect(() => {
    const hasUrlSettings = URL_KEYS.some((k) => new URLSearchParams(location.search).has(k));
    const saved = hasUrlSettings ? null : read();
    if (saved) void setParams({ ...saved, page: null });
    // Only on mount; later changes are handled by the effect below.
    // oxlint-disable-next-line react-hooks/exhaustive-deps, react/exhaustive-effect-dependencies
  }, []);

  const { status, size, sort, dir } = params;
  useEffect(() => {
    // The first pass still sees the default values, so we skip it to avoid wiping the saved settings.
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    write({ status, size, sort, dir });
  }, [status, size, sort, dir]);
}
