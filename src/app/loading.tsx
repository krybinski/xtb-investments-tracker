import { Skeleton } from "@/components/ui/skeleton";

/**
 * Content skeleton without any text, so it fits any language. Next shows it while a route segment loads,
 * and the root layout shows it until the page is rendered in the language of the request.
 */
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-8 w-full max-w-md" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
