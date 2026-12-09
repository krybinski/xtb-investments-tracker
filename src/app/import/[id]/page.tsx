import type { Metadata } from "next";
import { Suspense } from "react";
import { ImportPreview } from "@/components/import/import-preview";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Podgląd importu" };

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
