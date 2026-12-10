"use client";

import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface CountBadgeProps {
  /** For screen readers, before the count. */
  label: string;
  count: string;
  tooltip: string;
}

/** `×N` with an explanation in a tooltip. */
export function CountBadge({ label, count, tooltip }: CountBadgeProps) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Badge variant="secondary" className="tabular-nums" />}>
        <span className="sr-only">{label} </span>×{count}
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}
