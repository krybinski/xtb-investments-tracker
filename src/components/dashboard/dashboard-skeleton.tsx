import { Skeleton } from "@/components/ui/skeleton";

/** Szkielet pulpitu na czas pobierania danych z bazy (obejmuje KPI i tabelę). */
export function DashboardSkeleton() {
  return (
    <output className="block space-y-6" aria-label="Wczytywanie danych">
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
