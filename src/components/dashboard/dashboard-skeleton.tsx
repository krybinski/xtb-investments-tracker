"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

/** Dashboard skeleton while data is loaded from the database (covers the KPIs and the table). */
export function DashboardSkeleton() {
  const t = useTranslations("common");
  return (
    <output className="block space-y-6" aria-label={t("loading")}>
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-8 w-full max-w-md" />
      <Skeleton className="h-96 w-full" />
    </output>
  );
}
