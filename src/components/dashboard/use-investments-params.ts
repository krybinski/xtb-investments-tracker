"use client";

import {
  parseAsInteger,
  parseAsNumberLiteral,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { useTransition } from "react";
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZES,
  SORT_DIRECTIONS,
  SORT_KEYS,
  STATUS_FILTERS,
} from "@/lib/portfolio/query";

export const SEARCH_DEBOUNCE_MS = 750;

// Te same klucze czyta serwer w `parseInvestmentsQuery`, więc nazwy muszą się zgadzać.
const parsers = {
  account: parseAsInteger,
  status: parseAsStringLiteral(STATUS_FILTERS).withDefault("all"),
  q: parseAsString.withDefault(""),
  page: parseAsInteger.withDefault(1),
  size: parseAsNumberLiteral(PAGE_SIZES).withDefault(DEFAULT_PAGE_SIZE),
  sort: parseAsStringLiteral(SORT_KEYS),
  dir: parseAsStringLiteral(SORT_DIRECTIONS).withDefault("asc"),
};

/**
 * Stan tabeli inwestycji w adresie URL. `shallow: false` sprawia, że każda zmiana renderuje stronę
 * ponownie na serwerze, a `isPending` pozwala przyciemnić tabelę, dopóki nie przyjdą nowe dane.
 */
export function useInvestmentsParams() {
  const [isPending, startTransition] = useTransition();
  const [params, setParams] = useQueryStates(parsers, { shallow: false, startTransition });
  return { params, setParams, isPending };
}
