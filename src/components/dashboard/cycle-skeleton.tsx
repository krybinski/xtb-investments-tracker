import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder of a cycle's page (back link, heading, figures and transactions) while the data loads. */
export function CycleSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-12 w-full max-w-md" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
