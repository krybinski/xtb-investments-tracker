// Rodzaj instrumentu i kraj giełdy z danych XTB, do ikon w tabeli. Czysta logika, bez zależności od UI.

export type InstrumentKind = "stock" | "etf" | "other";

/** Z pola `category` pliku XTB (np. „Stock”, „ETF”). Nieznane wartości to „other”. */
export function instrumentKind(category: string): InstrumentKind {
  const value = category.trim().toLowerCase();
  if (value.includes("etf") || value === "etc") return "etf";
  if (value.includes("stock") || value === "stk" || value.includes("share")) return "stock";
  return "other";
}

// Logo szukamy dwiema drogami. Domena jest pewniejsza, więc ma pierwszeństwo: Brandfetch rozpoznaje sam symbol
// bez giełdy, a poza USA łatwo wtedy o logo innej spółki o tym samym symbolu. Dla ETF-ów pokazujemy logo
// emitenta. Dopisuj tu kolejne instrumenty, gdy ikona zastępcza wyświetla się mimo istnienia logo.
const LOGO_DOMAINS: Record<string, string> = {
  "XTB.PL": "xtb.com",
  "CDR.PL": "cdprojekt.com",
  "PZU.PL": "pzu.pl",
  "DNP.PL": "marketdino.pl",
  "ANR.PL": "answear.com",
  "CRI.PL": "creotech.pl",
  "SNT.PL": "synektik.com.pl",
  "S2B.PL": "syn2bio.pl",
  "KMB.PL": "kombinatkonopny.pl",
  "ANT.US": "anthropic.com",
  "CBRS.US": "cerebras.ai",
  "NBIS.US": "nebius.com",
  "ETFBM40TR.PL": "betaetf.pl",
  "ETFBS80TR.PL": "betaetf.pl",
  "CSPX.UK": "ishares.com",
  "CNDX.UK": "ishares.com",
  "EIMI.UK": "ishares.com",
  "IDUS.UK": "ishares.com",
  "IGLN.UK": "ishares.com",
  "WSML.UK": "ishares.com",
  "RBOT.UK": "ishares.com",
  "EXUS.DE": "xtrackers.com",
  "WEBQ.DE": "amundi.com",
  "LSMC.DE": "amundi.com",
};

// Giełdy, dla których wolno zapytać o logo po samym symbolu (bez wpisu w `LOGO_DOMAINS`).
const LOGO_EXCHANGES = new Set(["US"]);

export type LogoSource = { type: "domain" | "ticker"; value: string };

/** Czym zapytać Brandfetch o logo instrumentu albo `null`, gdy nie ma pewnego sposobu. */
export function logoSource(ticker: string): LogoSource | null {
  const upper = ticker.toUpperCase();
  const domain = LOGO_DOMAINS[upper];
  if (domain) return { type: "domain", value: domain };
  const dot = upper.lastIndexOf(".");
  if (dot <= 0 || !LOGO_EXCHANGES.has(upper.slice(dot + 1))) return null;
  return { type: "ticker", value: upper.slice(0, dot) };
}
