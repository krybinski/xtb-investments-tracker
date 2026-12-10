import { cacheLife, cacheTag } from "next/cache";
import { buildPortfolio } from "./build";
import { PORTFOLIO_CACHE_TAG } from "./cache-tag";
import { loadPortfolioInput } from "./data";
import type { Portfolio } from "./types";

/**
 * Portfolio (investment cycles and KPIs) from the cache. Data changes only when an import is approved, which
 * calls `updateTag(PORTFOLIO_CACHE_TAG)`, so an entry can live long ("max") and is invalidated on demand.
 *
 * WARNING: call this only AFTER reading runtime data (e.g. `await searchParams`). Calling it before would
 * put the result in the page's static shell and run the database query during `next build`.
 */
export async function getPortfolio(): Promise<Portfolio> {
  "use cache";
  cacheTag(PORTFOLIO_CACHE_TAG);
  cacheLife("max");
  return buildPortfolio(await loadPortfolioInput());
}
