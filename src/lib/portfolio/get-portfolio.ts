import { cacheLife, cacheTag } from "next/cache";
import { buildPortfolio } from "./build";
import { loadPortfolioInput } from "./data";
import type { Portfolio } from "./types";

/**
 * Portfel (cykle inwestycji i KPI) z cache. Dane zmieniają się wyłącznie po zatwierdzeniu importu, które
 * woła `updateTag("portfolio")`, więc wpis może żyć długo ("max") i jest unieważniany na żądanie.
 *
 * UWAGA: wołaj to dopiero PO odczytaniu danych runtime (np. `await searchParams`). Wywołanie przed nimi sprawiłoby,
 * że wynik trafi do statycznej powłoki strony i zapytanie do bazy wykonałoby się już podczas `next build`.
 */
export async function getPortfolio(): Promise<Portfolio> {
  "use cache";
  cacheTag("portfolio");
  cacheLife("max");
  return buildPortfolio(await loadPortfolioInput());
}
