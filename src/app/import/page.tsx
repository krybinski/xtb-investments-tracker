import type { Metadata } from "next";
import { Suspense } from "react";
import { FileDropzone } from "@/components/import/file-dropzone";
import { ImportIntro } from "@/components/import/import-intro";
import { LastImports } from "@/components/import/last-imports";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Import" };

export default function ImportPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <ImportIntro />
      <Card>
        <CardContent>
          <FileDropzone />
        </CardContent>
      </Card>
      <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
        <LastImports />
      </Suspense>
    </div>
  );
}
