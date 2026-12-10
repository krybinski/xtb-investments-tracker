import {
  createLoader,
  createParser,
  createSerializer,
  parseAsNumberLiteral,
  parseAsString,
  parseAsStringEnum,
} from "nuqs/server";
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, SortDirection, SortKey, StatusFilter } from "./query";

// The state of the investments list lives in the URL. The server (`loadInvestmentsParams`) and the table in the
// browser (`useInvestmentsParams`) read it with these same parsers. Invalid values fall back to the defaults.

const parseAsPage = createParser({
  parse: (value) => {
    const page = Number(value);
    return Number.isInteger(page) && page >= 1 ? page : null;
  },
  serialize: String,
});

export const investmentsParsers = {
  status: parseAsStringEnum(Object.values(StatusFilter)).withDefault(StatusFilter.All),
  q: parseAsString.withDefault(""),
  page: parseAsPage.withDefault(1),
  size: parseAsNumberLiteral(PAGE_SIZES).withDefault(DEFAULT_PAGE_SIZE),
  sort: parseAsStringEnum(Object.values(SortKey)),
  dir: parseAsStringEnum(Object.values(SortDirection)).withDefault(SortDirection.Asc),
};

export const loadInvestmentsParams = createLoader(investmentsParsers);

/** The state as a query string (`?status=open`), without the values that are the defaults. */
export const serializeInvestmentsParams = createSerializer(investmentsParsers);
