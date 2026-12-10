import type { Metadata } from "next";
import { Suspense } from "react";
import { FileDropzone } from "@/components/import/file-dropzone";
import { ImportHistory } from "@/components/import/import-history";
import { ImportIntro } from "@/components/import/import-intro";
import { LastImports } from "@/components/import/last-imports";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// The root layout reads the language cookie before it renders anything, so this segment is always rendered at
// request time and cannot take part in instant-navigation validation.
export const instant = false;

export const metadata: Metadata = { title: "Import" };

export default function ImportPage() {
  return (
    <div className="space-y-6">
      <ImportIntro />
      <Card>
        <CardContent>
          <FileDropzone />
        </CardContent>
      </Card>
      <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
        <LastImports />
        <ImportHistory />
      </Suspense>
    </div>
  );
}
