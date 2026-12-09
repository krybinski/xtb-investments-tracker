import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder of the investments page (title, toolbar and table) while the data loads. */
export function InvestmentsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-8 w-full max-w-md" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
