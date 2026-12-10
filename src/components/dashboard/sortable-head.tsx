"use client";

import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { TableHead } from "@/components/ui/table";
import { SortDirection, type SortKey } from "@/lib/portfolio/query";
import { cn } from "@/lib/utils";
import { useInvestmentsParams } from "./investments-params";

/** Successive clicks on a header: ascending, descending, back to the default order. */
function nextSort(key: SortKey, sort: SortKey | null, dir: SortDirection) {
  if (sort !== key) return { sort: key, dir: null };
  return dir === SortDirection.Asc
    ? { sort: key, dir: SortDirection.Desc }
    : { sort: null, dir: null };
}

interface SortableHeadProps {
  sortKey: SortKey;
  right?: boolean;
  /** Next to the label, e.g. an <InfoHint>. */
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function SortableHead({ sortKey, right, hint, className, children }: SortableHeadProps) {
  const { params, setParams } = useInvestmentsParams();
  const active = params.sort === sortKey ? params.dir : null;
  const ascending = active === SortDirection.Asc;
  const Icon = active === null ? ArrowUpDownIcon : ascending ? ArrowUpIcon : ArrowDownIcon;

  return (
    <TableHead
      className={cn(right && "text-right", className)}
      aria-sort={active === null ? undefined : ascending ? "ascending" : "descending"}
      data-sort-key={sortKey}
    >
      <span className={cn("inline-flex items-center gap-1", right && "justify-end")}>
        <button
          type="button"
          onClick={() => setParams({ ...nextSort(sortKey, params.sort, params.dir), page: null })}
          className="inline-flex cursor-pointer items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {children}
          <Icon
            className={cn("size-3.5", active ? "text-foreground" : "text-muted-foreground/50")}
            aria-hidden
          />
        </button>
        {hint}
      </span>
    </TableHead>
  );
}
