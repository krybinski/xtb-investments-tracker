"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { STATUS_FILTERS, type StatusFilter } from "@/lib/portfolio/query";
import { SEARCH_DEBOUNCE_MS, useInvestmentsParams } from "./use-investments-params";
import { debounce } from "nuqs";

const STATUS_LABELS: Record<StatusFilter, string> = {
  all: "Wszystkie",
  open: "Otwarte",
  closed: "Zamknięte",
};

export function InvestmentsToolbar({ counts }: { counts: Record<StatusFilter, number> }) {
  const { params, setParams } = useInvestmentsParams();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative w-full sm:max-w-xs">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          aria-label="Szukaj instrumentu"
          placeholder="Szukaj instrumentu…"
          autoComplete="off"
          className="px-8 [&::-webkit-search-cancel-button]:hidden"
          value={params.q}
          // Pole reaguje od razu, a adres (i zapytanie na serwerze) aktualizuje się 750 ms po ostatnim znaku.
          onChange={(event) =>
            setParams(
              { q: event.target.value || null, page: null },
              { limitUrlUpdates: debounce(SEARCH_DEBOUNCE_MS), history: "replace" },
            )
          }
        />
        {params.q !== "" && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Wyczyść wyszukiwanie"
            className="absolute top-1/2 right-1.5 -translate-y-1/2"
            onClick={() => setParams({ q: null, page: null })}
          >
            <XIcon aria-hidden />
          </Button>
        )}
      </div>

      <ToggleGroup
        variant="outline"
        spacing={0}
        aria-label="Status inwestycji"
        value={[params.status]}
        onValueChange={(value) => {
          // Ponowne kliknięcie aktywnego przycisku zwraca pustą listę, a filtr ma zawsze jakąś wartość.
          const next = STATUS_FILTERS.find((s) => s === value[0]);
          if (next) setParams({ status: next, page: null });
        }}
      >
        {STATUS_FILTERS.map((status) => (
          <ToggleGroupItem key={status} value={status} className="gap-1.5">
            {STATUS_LABELS[status]}
            <span className="text-xs text-foreground/70 tabular-nums">{counts[status]}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
