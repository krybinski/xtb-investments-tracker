// Instrument kind and exchange country from XTB data, for the table icons. Pure logic, no UI dependencies.

export enum InstrumentKind {
  Stock = "stock",
  Etf = "etf",
  Other = "other",
}

/** From the XTB file's `category` field (e.g. “Stock”, “ETF”). Unknown values are “other”. */
export function instrumentKind(category: string): InstrumentKind {
  const value = category.trim().toLowerCase();
  if (value.includes("etf") || value === "etc") return InstrumentKind.Etf;
  if (value.includes("stock") || value === "stk" || value.includes("share")) {
    return InstrumentKind.Stock;
  }
  return InstrumentKind.Other;
}

// We look for logos in two ways. The domain is more reliable, so it takes precedence: Brandfetch resolves a bare symbol
// without the exchange, and outside the US that easily yields the logo of another company with the same symbol. For ETFs
// we show the issuer's logo. Add more instruments here when the fallback icon shows although a logo exists.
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

// Exchanges for which we may look up a logo by bare symbol (without an entry in `LOGO_DOMAINS`).
const LOGO_EXCHANGES = new Set(["US"]);

export type LogoSource = { type: "domain" | "ticker"; value: string };

/** What to ask Brandfetch for the instrument's logo, or `null` when there is no reliable way. */
export function logoSource(ticker: string): LogoSource | null {
  const upper = ticker.toUpperCase();
  const domain = LOGO_DOMAINS[upper];
  if (domain) return { type: "domain", value: domain };
  const dot = upper.lastIndexOf(".");
  if (dot <= 0 || !LOGO_EXCHANGES.has(upper.slice(dot + 1))) return null;
  return { type: "ticker", value: upper.slice(0, dot) };
}
