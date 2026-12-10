import type { Metadata } from "next";
import { Suspense } from "react";
import { ImportPreview } from "@/components/import/import-preview";
import { PreviewSkeleton } from "@/components/import/preview-skeleton";

// The root layout reads the language cookie before it renders anything, so this segment is always rendered at
// request time and cannot take part in instant-navigation validation.
export const instant = false;

export const metadata: Metadata = { title: "Import" };

export default function ImportPreviewPage({ params }: PageProps<"/import/[id]">) {
  // `params` and database queries are runtime data, so they must be behind the Suspense boundary (Cache Components).
  return (
    <Suspense fallback={<PreviewSkeleton />}>
      <ImportPreview params={params} />
    </Suspense>
  );
}
