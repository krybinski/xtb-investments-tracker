"use client";

import { useEffect, useRef } from "react";
import { parseStoredSettings, type TableSettings } from "@/lib/portfolio/table-settings";
import { useInvestmentsParams } from "./use-investments-params";

const STORAGE_KEY = "xtb-tracker:investments-table";
// We remember view settings, not the search, page or account: those change from visit to visit.
const URL_KEYS = ["status", "size", "sort", "dir"];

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
export function usePersistedTableSettings() {
  const { params, setParams } = useInvestmentsParams();
  const mounted = useRef(false);

  useEffect(() => {
    const hasUrlSettings = URL_KEYS.some((k) => new URLSearchParams(location.search).has(k));
    const saved = hasUrlSettings ? null : read();
    if (saved) void setParams({ ...saved, page: null });
    // Only on mount; later changes are handled by the effect below.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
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
