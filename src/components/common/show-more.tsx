"use client";

import { createContext, use, useState } from "react";
import { Button } from "@/components/ui/button";

// A long list with only its beginning shown. The rows can be rendered on the server: this holds just the choice
// of whether the rest is shown, so the three parts can sit anywhere inside <ShowMore> (e.g. in a table).

const ShowMoreContext = createContext<{ all: boolean; toggle: () => void } | null>(null);

function useShowMore() {
  const context = use(ShowMoreContext);
  if (!context) throw new Error("Must be used inside <ShowMore>");
  return context;
}

export function ShowMore({ children }: { children: React.ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <ShowMoreContext value={{ all, toggle: () => setAll((v) => !v) }}>{children}</ShowMoreContext>
  );
}

/** The part of the list that is shown only after “show all”. */
export function ShowMoreExtra({ children }: { children: React.ReactNode }) {
  return useShowMore().all ? children : null;
}

export function ShowMoreToggle({ showAll, showTop }: { showAll: string; showTop: string }) {
  const { all, toggle } = useShowMore();
  return (
    <Button variant="ghost" size="sm" aria-expanded={all} onClick={toggle}>
      {all ? showTop : showAll}
    </Button>
  );
}
