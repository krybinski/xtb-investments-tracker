"use client";

import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export interface Period {
  value: string;
  label: string;
  /** What the page shows for this period, rendered on the server. */
  content: React.ReactNode;
}

/** Switches between periods; the first one is shown until another is chosen. */
export function PeriodTabs({ label, periods }: { label: string; periods: Period[] }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const current = periods.find((p) => p.value === chosen) ?? periods[0];

  return (
    <>
      {periods.length > 1 && (
        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={1}
          className="max-w-full flex-wrap"
          aria-label={label}
          value={[current.value]}
          onValueChange={(value) => {
            // Clicking the active button again returns an empty list; one period is always shown.
            if (value[0]) setChosen(value[0]);
          }}
        >
          {periods.map((period) => (
            <ToggleGroupItem key={period.value} value={period.value}>
              {period.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      {current.content}
    </>
  );
}
