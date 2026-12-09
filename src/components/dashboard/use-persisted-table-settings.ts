"use client";

import { useEffect, useRef } from "react";
import {
  PAGE_SIZES,
  SORT_DIRECTIONS,
  SORT_KEYS,
  STATUS_FILTERS,
  type PageSize,
  type SortDirection,
  type SortKey,
  type StatusFilter,
} from "@/lib/portfolio/query";
import { useInvestmentsParams } from "./use-investments-params";

const STORAGE_KEY = "xtb-tracker:investments-table";
// Zapamiętujemy ustawienia widoku, a nie wyszukiwanie, stronę ani konto: te zmieniają się od wizyty do wizyty.
const URL_KEYS = ["status", "size", "sort", "dir"];

type Settings = {
  status: StatusFilter;
  size: PageSize;
  sort: SortKey | null;
  dir: SortDirection;
};

function read(): Settings | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof raw !== "object" || raw === null) return null;
    const r = raw as Record<string, unknown>;
    return {
      status: STATUS_FILTERS.find((s) => s === r.status) ?? "all",
      size: PAGE_SIZES.find((s) => s === r.size) ?? PAGE_SIZES[0],
      sort: SORT_KEYS.find((k) => k === r.sort) ?? null,
      dir: SORT_DIRECTIONS.find((d) => d === r.dir) ?? "asc",
    };
  } catch {
    return null;
  }
}

function write(settings: Settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Tryb prywatny lub pełny magazyn: brak zapamiętania nie jest błędem.
  }
}

/**
 * Przywraca ostatnie ustawienia tabeli (filtr statusu, rozmiar strony, sortowanie) z localStorage, jeśli
 * adres nie niesie własnych, a potem zapisuje każdą zmianę. Adres ma pierwszeństwo, więc udostępniony
 * link zawsze pokazuje to, co ma w sobie.
 */
export function usePersistedTableSettings() {
  const { params, setParams } = useInvestmentsParams();
  const mounted = useRef(false);

  useEffect(() => {
    const hasUrlSettings = URL_KEYS.some((k) => new URLSearchParams(location.search).has(k));
    const saved = hasUrlSettings ? null : read();
    if (saved) void setParams({ ...saved, page: null });
    // Tylko przy montowaniu; kolejne zmiany obsługuje efekt poniżej.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { status, size, sort, dir } = params;
  useEffect(() => {
    // Pierwszy przebieg widzi jeszcze wartości domyślne, więc pomijamy go, żeby nie skasować zapisu.
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    write({ status, size, sort, dir });
  }, [status, size, sort, dir]);
}
