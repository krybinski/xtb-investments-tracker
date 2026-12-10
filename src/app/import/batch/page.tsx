import type { Metadata } from "next";
import { Suspense } from "react";
import { ImportBatch } from "@/components/import/import-batch";
import { PreviewSkeleton } from "@/components/import/preview-skeleton";

// The root layout renders the page only after the language saved in the browser is known, so on the server this
// segment is intentionally not rendered and cannot take part in instant-navigation validation.
export const instant = false;

export const metadata: Metadata = { title: "Import" };

export default function ImportBatchPage({ searchParams }: PageProps<"/import/batch">) {
  // `searchParams` and database queries are runtime data, so they must be behind the Suspense boundary.
  return (
    <Suspense fallback={<PreviewSkeleton />}>
      <ImportBatch searchParams={searchParams} />
    </Suspense>
  );
}
