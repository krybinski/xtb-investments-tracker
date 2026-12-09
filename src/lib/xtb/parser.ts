import ExcelJS from "exceljs";
import { XtbParseError } from "./errors";
import { parseNumber } from "./numbers";

// Format pliku XTB (xStation, eksport XLSX), ustalony na prawdziwych plikach. Szczegóły w PLAN.md, sekcja 4.
//
// Plik dotyczy jednego konta i ma trzy arkusze:
//   "Closed Positions" i "Cash Operations": wiersze 1-4 to nagłówek (Account number, Date from/to (UTC)),
//     tabela od wiersza 5, a na końcu wiersz sumy ("Profit/loss" albo Type = "Total").
//   "Open Positions": nagłówek z "Data as of report generated" i metrykami (Open position value/profit),
//     tabela pozycji od wiersza 9. Numer konta w tym arkuszu jest błędny (zawsze konto główne), więc go ignorujemy.
// Czas jest w UTC, kwoty w PLN. Wiersze szukamy po nazwach kolumn, a nie po numerach wierszy.

export type RawRecord = {
  rowNumber: number;
  /** Wartości komórek pod nazwami kolumn zapisanymi małymi literami. */
  values: Record<string, unknown>;
};

export type RawTable = {
  headerRow: number;
  records: RawRecord[];
};

export type RawWorkbook = {
  accountNo: string;
  dateFrom: Date | null;
  dateTo: Date | null;
  exportedAt: Date | null;
  cash: RawTable;
  closed: RawTable;
  /** `null`, gdy arkusz nie ma tabeli pozycji (traktujemy to jak brak pozycji otwartych). */
  open: RawTable | null;
  openValue: number | null;
  openProfit: number | null;
  /** Wartość kolumny Product z tabelki metryk arkusza Open Positions. */
  openProduct: string | null;
};

const SHEET_NAMES = {
  closed: "closed positions",
  cash: "cash operations",
  open: "open positions",
} as const;

const CLOSED_COLUMNS = [
  "instrument",
  "ticker",
  "category",
  "type",
  "volume",
  "open price",
  "open time (utc)",
  "close price",
  "close time (utc)",
  "product",
  "profit/loss",
  "gross profit",
  "purchase value",
  "sale value",
  "position id",
];

const CASH_COLUMNS = ["type", "time", "amount", "id", "product"];

const OPEN_COLUMNS = [
  "product",
  "instrument/position",
  "ticker",
  "category",
  "type",
  "volume",
  "value",
  "current price",
  "open price",
  "open time (utc)",
  "net profit",
];

/** Upraszcza wartość komórki ExcelJS (formuły, rich text, hiperłącza) do liczby, tekstu lub daty. */
export function cellValue(value: ExcelJS.CellValue | undefined): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value;
  if (typeof value !== "object") return value;
  if ("result" in value) return cellValue(value.result as ExcelJS.CellValue);
  if ("richText" in value) return value.richText.map((part) => part.text).join("");
  if ("text" in value) return value.text;
  return null; // błędy komórek (#N/A itp.)
}

export function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

/** Data z komórki: obiekt Date albo tekst ISO (bez strefy traktowany jako UTC). */
export function toDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(text);
  const iso = text.replace(" ", "T");
  const date = new Date(hasZone ? iso : `${iso}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function findSheet(workbook: ExcelJS.Workbook, name: string): ExcelJS.Worksheet | undefined {
  return workbook.worksheets.find((sheet) => sheet.name.trim().toLowerCase() === name);
}

/** Pary "etykieta w kolumnie A, wartość w kolumnie B" z początku arkusza. */
function readHeaderBlock(sheet: ExcelJS.Worksheet, maxRows = 10): Map<string, unknown> {
  const block = new Map<string, unknown>();
  const last = Math.min(sheet.rowCount, maxRows);
  for (let r = 1; r <= last; r++) {
    const row = sheet.getRow(r);
    const label = cellText(cellValue(row.getCell(1).value)).toLowerCase();
    if (label) block.set(label, cellValue(row.getCell(2).value));
  }
  return block;
}

/** Znajduje wiersz nagłówka tabeli po nazwach kolumn i czyta wszystkie wiersze pod nim. */
function readTable(
  sheet: ExcelJS.Worksheet,
  requiredColumns: string[],
  maxScan = 40,
): RawTable | null {
  const lastScan = Math.min(sheet.rowCount, maxScan);
  for (let r = 1; r <= lastScan; r++) {
    const columns = new Map<string, number>();
    sheet.getRow(r).eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const name = cellText(cellValue(cell.value)).toLowerCase();
      if (name && !columns.has(name)) columns.set(name, colNumber);
    });
    if (!requiredColumns.every((name) => columns.has(name))) continue;

    const records: RawRecord[] = [];
    for (let rowNumber = r + 1; rowNumber <= sheet.rowCount; rowNumber++) {
      const row = sheet.getRow(rowNumber);
      const values: Record<string, unknown> = {};
      let hasData = false;
      for (const [name, colNumber] of columns) {
        const value = cellValue(row.getCell(colNumber).value);
        values[name] = value;
        if (value !== null && cellText(value) !== "") hasData = true;
      }
      if (hasData) records.push({ rowNumber, values });
    }
    return { headerRow: r, records };
  }
  return null;
}

function requireTable(sheet: ExcelJS.Worksheet, columns: string[]): RawTable {
  const table = readTable(sheet, columns);
  if (!table) {
    throw new XtbParseError(
      `W arkuszu „${sheet.name}” nie znaleziono tabeli z oczekiwanymi kolumnami (${columns.slice(0, 4).join(", ")}…). To nie wygląda na eksport z xStation.`,
    );
  }
  return table;
}

function readAccountNo(sheet: ExcelJS.Worksheet): string {
  const value = readHeaderBlock(sheet).get("account number");
  const text = cellText(value);
  if (!text) {
    throw new XtbParseError(`W arkuszu „${sheet.name}” brakuje numeru konta („Account number”).`);
  }
  return text;
}

/** Metryki "Open position value/profit" leżą nad tabelą pozycji: A = Product, B = nazwa metryki, C = kwota. */
function readOpenMetrics(sheet: ExcelJS.Worksheet, beforeRow: number) {
  const metrics = {
    value: null as number | null,
    profit: null as number | null,
    product: null as string | null,
  };
  for (let r = 1; r < beforeRow; r++) {
    const row = sheet.getRow(r);
    const metric = cellText(cellValue(row.getCell(2).value)).toLowerCase();
    const amount = parseNumber(cellValue(row.getCell(3).value));
    if (metric === "open position value") metrics.value = amount;
    if (metric === "open position profit") metrics.profit = amount;
    if (metric.startsWith("open position")) {
      metrics.product ??= cellText(cellValue(row.getCell(1).value)) || null;
    }
  }
  return metrics;
}

/** Wczytuje plik XLSX i zwraca surowe tabele. Nie interpretuje jeszcze wartości wierszy. */
export async function readXtbWorkbook(
  data: Buffer | ArrayBuffer | Uint8Array,
): Promise<RawWorkbook> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(
      Buffer.from(data as ArrayBuffer) as unknown as Parameters<typeof workbook.xlsx.load>[0],
    );
  } catch {
    throw new XtbParseError(
      "Nie udało się odczytać pliku. Wybierz plik .xlsx wyeksportowany z xStation.",
    );
  }

  const closedSheet = findSheet(workbook, SHEET_NAMES.closed);
  const cashSheet = findSheet(workbook, SHEET_NAMES.cash);
  const openSheet = findSheet(workbook, SHEET_NAMES.open);
  const missing = [
    !closedSheet && "Closed Positions",
    !cashSheet && "Cash Operations",
    !openSheet && "Open Positions",
  ].filter(Boolean);
  if (!closedSheet || !cashSheet || !openSheet) {
    throw new XtbParseError(
      `Brak arkuszy: ${missing.join(", ")}. To nie wygląda na eksport z xStation (oczekiwane arkusze: Closed Positions, Cash Operations, Open Positions).`,
    );
  }

  const cashAccount = readAccountNo(cashSheet);
  const closedAccount = readAccountNo(closedSheet);
  if (cashAccount !== closedAccount) {
    throw new XtbParseError(
      `Arkusze zawierają różne numery kont (${closedAccount} i ${cashAccount}). Plik powinien dotyczyć jednego konta.`,
    );
  }

  const cashHeader = readHeaderBlock(cashSheet);
  const openHeader = readHeaderBlock(openSheet);
  const cash = requireTable(cashSheet, CASH_COLUMNS);
  const closed = requireTable(closedSheet, CLOSED_COLUMNS);
  const open = readTable(openSheet, OPEN_COLUMNS);
  const metrics = readOpenMetrics(openSheet, open?.headerRow ?? openSheet.rowCount + 1);

  return {
    accountNo: cashAccount,
    dateFrom: toDate(cashHeader.get("date from (utc)")),
    dateTo: toDate(cashHeader.get("date to (utc)")),
    exportedAt: toDate(openHeader.get("data as of report generated")),
    cash,
    closed,
    open,
    openValue: metrics.value,
    openProfit: metrics.profit,
    openProduct: metrics.product,
  };
}
