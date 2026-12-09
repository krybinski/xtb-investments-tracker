import type { Metadata } from "next";
import { Suspense } from "react";
import { FileDropzone } from "@/components/import/file-dropzone";
import { LastImports } from "@/components/import/last-imports";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Import" };

export default function ImportPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Import danych z XTB</h1>
        <p className="text-sm text-muted-foreground">
          Po wybraniu pliku zobaczysz podgląd tego, co zostanie dodane. Dane trafią do bazy dopiero
          po Twoim zatwierdzeniu.
        </p>
      </div>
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
