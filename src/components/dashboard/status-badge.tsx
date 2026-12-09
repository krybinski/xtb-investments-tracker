"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { InvestmentCycle } from "@/lib/portfolio/types";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: InvestmentCycle["status"] }) {
  const t = useTranslations("status");
  const open = status === "open";
  return (
    <Badge variant={open ? "secondary" : "outline"} className="gap-1.5 font-normal">
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          open ? "bg-emerald-500" : "border border-muted-foreground",
        )}
      />
      {open ? t("open") : t("closed")}
    </Badge>
  );
}
