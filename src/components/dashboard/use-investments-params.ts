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

// The server reads the same keys in `parseInvestmentsQuery`, so the names must match.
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
 * Investments table state in the URL. `shallow: false` makes every change re-render the page
 * on the server, and `isPending` lets us dim the table until the new data arrives.
 */
export function useInvestmentsParams() {
  const [isPending, startTransition] = useTransition();
  const [params, setParams] = useQueryStates(parsers, { shallow: false, startTransition });
  return { params, setParams, isPending };
}
