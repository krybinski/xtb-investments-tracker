import ExcelJS from "exceljs";

// Builds an XLSX file in the layout of an xStation export (see src/lib/xtb/parser.ts), so tests
// do not depend on real, private data. All values are made up.

export type CashRow = {
  type: string;
  time: Date;
  amount: number;
  id: string;
  ticker?: string;
  instrument?: string;
  positionId?: string;
  comment?: string;
  product?: string;
};

export type ClosedRow = {
  instrument: string;
  ticker: string;
  volume: number;
  openPrice: number;
  openedAt: Date;
  closePrice: number;
  closedAt: Date;
  profitLoss: number;
  purchaseValue: number;
  saleValue: number;
  positionId: string;
  type?: string;
  commission?: number;
  product?: string;
};

export type OpenPositionRow = {
  positionId: string;
  volume: number;
  value: number;
  currentPrice: number;
  openPrice: number;
  openedAt: Date;
  netProfit: number;
};

export type OpenInstrument = {
  name: string;
  ticker: string;
  positions: OpenPositionRow[];
};

export type WorkbookSpec = {
  accountNo?: string;
  product?: string;
  dateFrom?: Date | null;
  dateTo?: Date | null;
  exportedAt?: Date | null;
  cash?: CashRow[];
  closed?: ClosedRow[];
  open?: OpenInstrument[];
  /** Overrides of the "Total" rows, e.g. to simulate a discrepancy. */
  cashTotal?: number | null;
  closedTotal?: number | null;
  /** Names of the sheets to leave out. */
  omitSheets?: string[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;

function header(sheet: ExcelJS.Worksheet, title: string, spec: Required<WorkbookSpec>) {
  sheet.addRow(["Account number", spec.accountNo]);
  sheet.addRow([title, ""]);
  sheet.addRow(["Date from (UTC)", spec.dateFrom]);
  sheet.addRow(["Date to (UTC)", spec.dateTo]);
}

export async function buildXtbWorkbook(input: WorkbookSpec = {}): Promise<Buffer> {
  const spec = {
    accountNo: "00000001",
    product: "IKE",
    dateFrom: new Date("2025-12-31T23:00:00Z"),
    dateTo: new Date("2026-12-09T09:00:00Z"),
    exportedAt: new Date("2026-12-09T09:00:05Z"),
    cash: [],
    closed: [],
    open: [],
    cashTotal: undefined,
    closedTotal: undefined,
    omitSheets: [],
    ...input,
  } as Required<WorkbookSpec> & { cashTotal?: number | null; closedTotal?: number | null };

  const workbook = new ExcelJS.Workbook();
  const omit = new Set(spec.omitSheets);

  if (!omit.has("Closed Positions")) {
    const sheet = workbook.addWorksheet("Closed Positions");
    header(sheet, "Closed Positions", spec);
    sheet.addRow([
      "Instrument",
      "Ticker",
      "Category",
      "Type",
      "Volume",
      "Open Price",
      "Open Time (UTC)",
      "Close Price",
      "Close Time (UTC)",
      "Product",
      "Profit/Loss",
      "Gross Profit",
      "Purchase Value",
      "Sale Value",
      "Commission",
      "Position ID",
      "Comment",
    ]);
    for (const r of spec.closed) {
      sheet.addRow([
        r.instrument,
        r.ticker,
        "ETF",
        r.type ?? "BUY",
        r.volume,
        r.openPrice,
        r.openedAt,
        r.closePrice,
        r.closedAt,
        r.product ?? spec.product,
        r.profitLoss,
        r.profitLoss - (r.commission ?? 0),
        r.purchaseValue,
        r.saleValue,
        r.commission ?? 0,
        r.positionId,
        "",
      ]);
    }
    const total =
      spec.closedTotal !== undefined
        ? spec.closedTotal
        : round2(spec.closed.reduce((a, r) => a + r.profitLoss, 0));
    if (total !== null) sheet.addRow(["Profit/Loss", ...Array(9).fill(""), total]);
  }

  if (!omit.has("Cash Operations")) {
    const sheet = workbook.addWorksheet("Cash Operations");
    header(sheet, "Cash Operations", spec);
    sheet.addRow([
      "Type",
      "Instrument",
      "Ticker",
      "Category",
      "Time",
      "Amount",
      "ID",
      "Comment",
      "Product",
      "Position ID",
    ]);
    for (const r of spec.cash) {
      sheet.addRow([
        r.type,
        r.instrument ?? "",
        r.ticker ?? "",
        r.ticker ? "ETF" : "",
        r.time,
        r.amount,
        r.id,
        r.comment ?? "",
        r.product ?? spec.product,
        r.positionId ?? "",
      ]);
    }
    const total =
      spec.cashTotal !== undefined
        ? spec.cashTotal
        : round2(spec.cash.reduce((a, r) => a + r.amount, 0));
    if (total !== null) sheet.addRow(["Total", "", "", "", "", total]);
  }

  if (!omit.has("Open Positions")) {
    const sheet = workbook.addWorksheet("Open Positions");
    const positions = spec.open.flatMap((i) => i.positions);
    sheet.addRow(["Account number", "99999999"]); // XTB writes the wrong account here
    sheet.addRow(["Open Positions", ""]);
    sheet.addRow(["Data as of report generated", spec.exportedAt]);
    sheet.addRow(["Product", "Metric", "Amount", "Currency"]);
    sheet.addRow([
      spec.product,
      "Open position value",
      round2(positions.reduce((a, p) => a + p.value, 0)),
      "",
    ]);
    sheet.addRow([
      spec.product,
      "Open position profit",
      round2(positions.reduce((a, p) => a + p.netProfit, 0)),
      "",
    ]);
    sheet.addRow([]);
    sheet.addRow([
      "Note",
      "Summary values and open positions are shown as of the report generation time",
    ]);
    sheet.addRow([
      "Product",
      "Instrument/Position",
      "Ticker",
      "Category",
      "Type",
      "Volume",
      "Value",
      "Current price",
      "Open price",
      "Open time (UTC)",
      "Net Profit",
    ]);
    for (const instrument of spec.open) {
      const volume = instrument.positions.reduce((a, p) => a + p.volume, 0);
      const value = instrument.positions.reduce((a, p) => a + p.value, 0);
      sheet.addRow([spec.product, instrument.name, instrument.ticker, "ETF", "", volume, value]);
      for (const p of instrument.positions) {
        sheet.addRow([
          spec.product,
          p.positionId,
          instrument.ticker,
          "",
          "BUY",
          p.volume,
          p.value,
          p.currentPrice,
          p.openPrice,
          p.openedAt,
          p.netProfit,
        ]);
      }
    }
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

const d = (s: string) => new Date(`${s}Z`);

/** The shared fixture: one IKE account with overlapping and identical closed positions, dividends and an open position. */
export function fixtureSpec(): WorkbookSpec {
  return {
    cash: [
      { type: "IKE deposit", time: d("2026-01-10T10:00:00"), amount: 2000, id: "9001" },
      {
        type: "Stock purchase",
        time: d("2026-01-12T10:00:00"),
        amount: -300,
        id: "9002",
        ticker: "AAA.PL",
        instrument: "Alpha ETF",
        positionId: "1001",
        comment: "OPEN BUY 2 @ 150",
      },
      {
        type: "Stock purchase",
        time: d("2026-02-01T10:00:00"),
        amount: -150,
        id: "9003",
        ticker: "AAA.PL",
        instrument: "Alpha ETF",
        positionId: "1002",
        comment: "OPEN BUY 1 @ 150",
      },
      {
        type: "Stock sell",
        time: d("2026-03-01T10:00:00"),
        amount: 480,
        id: "9004",
        ticker: "AAA.PL",
        instrument: "Alpha ETF",
        positionId: "1001",
        comment: "CLOSE BUY 3 @ 160",
      },
      {
        type: "Dividend",
        time: d("2026-03-15T10:00:00"),
        amount: 10,
        id: "9005",
        ticker: "AAA.PL",
        instrument: "Alpha ETF",
      },
      {
        type: "Dividend tax",
        time: d("2026-03-15T10:00:01"),
        amount: -1.9,
        id: "9006",
        ticker: "AAA.PL",
        instrument: "Alpha ETF",
      },
      { type: "Free funds interest", time: d("2026-04-01T10:00:00"), amount: 0.12, id: "9007" },
      {
        type: "Stock purchase",
        time: d("2026-05-01T10:00:00"),
        amount: -500,
        id: "9008",
        ticker: "BBB.DE",
        instrument: "Beta ETF",
        positionId: "2001",
        comment: "OPEN BUY 5 @ 20",
      },
    ],
    closed: [
      {
        instrument: "Alpha ETF",
        ticker: "AAA.PL",
        volume: 2,
        openPrice: 150,
        openedAt: d("2026-01-12T10:00:00"),
        closePrice: 160,
        closedAt: d("2026-03-01T10:00:00"),
        profitLoss: 20,
        purchaseValue: 300,
        saleValue: 320,
        positionId: "1001",
      },
      {
        instrument: "Alpha ETF",
        ticker: "AAA.PL",
        volume: 1,
        openPrice: 150,
        openedAt: d("2026-02-01T10:00:00"),
        closePrice: 160,
        closedAt: d("2026-03-01T10:00:00"),
        profitLoss: 10,
        purchaseValue: 150,
        saleValue: 160,
        positionId: "1002",
      },
    ],
    open: [
      {
        name: "Beta ETF",
        ticker: "BBB.DE",
        positions: [
          {
            positionId: "2001",
            volume: 5,
            value: 550,
            currentPrice: 22,
            openPrice: 20,
            openedAt: d("2026-05-01T10:00:00"),
            netProfit: 50,
          },
        ],
      },
    ],
  };
}
