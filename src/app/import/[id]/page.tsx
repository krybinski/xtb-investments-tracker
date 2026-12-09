import type { Metadata } from "next";
import { Suspense } from "react";
import { ImportPreview } from "@/components/import/import-preview";
import { Skeleton } from "@/components/ui/skeleton";

// The root layout renders the page only after the language saved in the browser is known, so on the server this
// segment is intentionally not rendered and cannot take part in instant-navigation validation.
export const instant = false;

export const metadata: Metadata = { title: "Import" };

function PreviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

export default function ImportPreviewPage({ params }: PageProps<"/import/[id]">) {
  // `params` and database queries are runtime data, so they must be behind the Suspense boundary (Cache Components).
  return (
    <Suspense fallback={<PreviewSkeleton />}>
      <ImportPreview params={params} />
    </Suspense>
  );
}
