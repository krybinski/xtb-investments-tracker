import { Money } from "@/components/common/money";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime, formatInteger, formatQuantity } from "@/lib/format";
import type { StagedImport } from "@/lib/import/staged";

// Podgląd pokazuje wszystkie nowe rekordy, ale przy bardzo dużych plikach ogranicza liczbę wierszy w DOM.
const MAX_ROWS = 300;

function TableFrame({ total, children }: { total: number; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      {/* Przewijany obszar musi dać się przewijać klawiaturą, więc jest fokusowalny i ma nazwę. */}
      <section
        aria-label="Nowe rekordy"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- WCAG: przewijany obszar musi mieć fokus
        tabIndex={0}
        className="max-h-[28rem] overflow-y-auto rounded-lg border focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {children}
      </section>
      {total > MAX_ROWS ? (
        <p className="text-sm text-muted-foreground">
          Pokazano pierwsze {formatInteger(MAX_ROWS)} z {formatInteger(total)} rekordów. Wszystkie
          zostaną zapisane po zatwierdzeniu.
        </p>
      ) : null}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function CashOperationsTable({ rows }: { rows: StagedImport["cashOperations"] }) {
  if (rows.length === 0) return <Empty>Brak nowych operacji gotówkowych.</Empty>;
  const sorted = rows.toSorted((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  return (
    <TableFrame total={rows.length}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Data</TableHead>
            <TableHead>Typ</TableHead>
            <TableHead>Instrument</TableHead>
            <TableHead className="text-right">Kwota</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.slice(0, MAX_ROWS).map((row) => (
            <TableRow key={row.xtbId}>
              <TableCell className="whitespace-nowrap">{formatDateTime(row.occurredAt)}</TableCell>
              <TableCell>{row.rawType}</TableCell>
              <TableCell>
                {row.ticker ?? <span className="text-muted-foreground">—</span>}
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.amount} signed />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableFrame>
  );
}

export function ClosedPositionsTable({ rows }: { rows: StagedImport["closedPositions"] }) {
  if (rows.length === 0) return <Empty>Brak nowych pozycji zamkniętych.</Empty>;
  const sorted = rows.toSorted((a, b) => b.closedAt.getTime() - a.closedAt.getTime());
  return (
    <TableFrame total={rows.length}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Instrument</TableHead>
            <TableHead>Otwarcie</TableHead>
            <TableHead>Zamknięcie</TableHead>
            <TableHead className="text-right">Wolumen</TableHead>
            <TableHead className="text-right">Zakup</TableHead>
            <TableHead className="text-right">Sprzedaż</TableHead>
            <TableHead className="text-right">Wynik</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.slice(0, MAX_ROWS).map((row) => (
            <TableRow key={row.dedupKey}>
              <TableCell>
                <span className="font-medium">{row.ticker}</span>
                <span className="block max-w-56 truncate text-xs text-muted-foreground">
                  {row.instrumentName}
                </span>
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatDateTime(row.openedAt)}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDateTime(row.closedAt)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatQuantity(row.volume)}
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.purchaseValue} />
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.saleValue} />
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.profitLoss} signed />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableFrame>
  );
}

export function OpenPositionsTable({ rows }: { rows: StagedImport["openPositions"] }) {
  if (rows.length === 0) return <Empty>Brak otwartych pozycji w tym pliku.</Empty>;
  const sorted = rows.toSorted((a, b) => b.openedAt.getTime() - a.openedAt.getTime());
  return (
    <TableFrame total={rows.length}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Instrument</TableHead>
            <TableHead>Otwarcie</TableHead>
            <TableHead className="text-right">Wolumen</TableHead>
            <TableHead className="text-right">Wartość</TableHead>
            <TableHead className="text-right">Wynik</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.slice(0, MAX_ROWS).map((row) => (
            <TableRow key={row.positionId}>
              <TableCell>
                <span className="font-medium">{row.ticker}</span>
                <span className="block max-w-56 truncate text-xs text-muted-foreground">
                  {row.instrumentName}
                </span>
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatDateTime(row.openedAt)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatQuantity(row.volume)}
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.value} />
              </TableCell>
              <TableCell className="text-right">
                <Money value={row.netProfit} signed />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableFrame>
  );
}
