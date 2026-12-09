import { inferInstrumentCurrency } from "./currency";
import { computeCycleMetrics, toTransaction } from "./metrics";
import type {
  CashEvent,
  CashEventInput,
  CycleTransaction,
  InvestmentCycle,
  PositionInput,
} from "./types";

// Cykl inwestycji (PLAN.md, sekcja 7): zbiór pozycji jednego instrumentu na jednym koncie, których przedziały
// [otwarcie, zamknięcie] na siebie zachodzą. Gdy kolejna pozycja otwiera się dopiero po zamknięciu wszystkich
// poprzednich, zaczyna się nowy cykl. Pozycja otwarta ma koniec w nieskończoności.

const END_OF_TIME = Number.POSITIVE_INFINITY;
const end = (p: PositionInput) => (p.closedAt === null ? END_OF_TIME : p.closedAt.getTime());
const groupKey = (accountId: number, ticker: string) => `${accountId}\u0000${ticker}`;

type Cluster = { start: number; end: number; positions: PositionInput[] };

/** Dzieli pozycje jednego instrumentu na rozłączne, uporządkowane w czasie klastry (cykle). */
function clusterPositions(positions: readonly PositionInput[]): Cluster[] {
  const sorted = positions.toSorted(
    (a, b) => a.openedAt.getTime() - b.openedAt.getTime() || end(a) - end(b),
  );
  const clusters: Cluster[] = [];
  for (const position of sorted) {
    const current = clusters.at(-1);
    // Dotknięcie (otwarcie równo w chwili zamknięcia) traktujemy jak zachodzenie, więc to ten sam cykl.
    if (current && position.openedAt.getTime() <= current.end) {
      current.positions.push(position);
      current.end = Math.max(current.end, end(position));
    } else {
      clusters.push({
        start: position.openedAt.getTime(),
        end: end(position),
        positions: [position],
      });
    }
  }
  return clusters;
}

/**
 * Wybiera cykl dla zdarzenia gotówkowego: ten, w którego przedziale wypada, a jeśli wypada po jego zamknięciu,
 * to ostatni cykl przed zdarzeniem. Zdarzenie sprzed pierwszego cyklu trafia do pierwszego.
 * Cykle są rozłączne i uporządkowane, więc wystarczy ostatni, który zaczął się nie później niż zdarzenie.
 */
function clusterIndexFor(clusters: readonly Cluster[], occurredAt: Date): number {
  let index = 0;
  for (let i = 0; i < clusters.length; i++) {
    if (clusters[i].start <= occurredAt.getTime()) index = i;
    else break;
  }
  return index;
}

export type CyclesResult = {
  cycles: InvestmentCycle[];
  /** Zdarzenia, których nie da się przypisać do cyklu (brak tickera albo brak pozycji tego instrumentu). */
  unassigned: CashEventInput[];
};

export function buildCycles(
  positions: readonly PositionInput[],
  events: readonly CashEventInput[],
): CyclesResult {
  const positionsByInstrument = new Map<string, PositionInput[]>();
  for (const p of positions) {
    const key = groupKey(p.accountId, p.ticker);
    positionsByInstrument.set(key, [...(positionsByInstrument.get(key) ?? []), p]);
  }

  const unassigned: CashEventInput[] = [];
  const eventsByInstrument = new Map<string, CashEventInput[]>();
  for (const event of events) {
    const key = event.ticker === null ? null : groupKey(event.accountId, event.ticker);
    if (key === null || !positionsByInstrument.has(key)) {
      unassigned.push(event);
      continue;
    }
    eventsByInstrument.set(key, [...(eventsByInstrument.get(key) ?? []), event]);
  }

  const cycles: InvestmentCycle[] = [];
  for (const [key, group] of positionsByInstrument) {
    const clusters = clusterPositions(group);

    const dividends: CashEvent[][] = clusters.map(() => []);
    const fees: CashEvent[][] = clusters.map(() => []);
    for (const event of eventsByInstrument.get(key) ?? []) {
      const target = clusterIndexFor(clusters, event.occurredAt);
      (event.kind === "dividend" ? dividends : fees)[target].push({
        occurredAt: event.occurredAt,
        amount: event.amount,
      });
    }

    clusters.forEach((cluster, i) => {
      const transactions: CycleTransaction[] = cluster.positions.map(toTransaction);
      const latest = cluster.positions.reduce((a, b) => (b.openedAt >= a.openedAt ? b : a));
      const isOpen = cluster.end === END_OF_TIME;
      const closedAt = isOpen ? null : new Date(cluster.end);
      const lastActivity = Math.max(
        ...cluster.positions.flatMap((p) => [p.openedAt.getTime(), p.closedAt?.getTime() ?? 0]),
      );
      cycles.push({
        id: `${latest.accountId}:${latest.ticker}:${i + 1}`,
        accountId: latest.accountId,
        accountProduct: latest.accountProduct,
        ticker: latest.ticker,
        instrumentName: latest.instrumentName,
        category: latest.category,
        currency: inferInstrumentCurrency(latest.ticker, cluster.positions),
        cycleIndex: i + 1,
        cycleCount: clusters.length,
        status: isOpen ? "open" : "closed",
        openedAt: new Date(cluster.start),
        closedAt,
        lastActivityAt: new Date(lastActivity),
        transactions,
        dividends: dividends[i],
        fees: fees[i],
        metrics: computeCycleMetrics(transactions, dividends[i], fees[i]),
      });
    });
  }

  return { cycles, unassigned };
}
