import { notFound } from "next/navigation";
import { ImportPreviewView } from "@/components/import/import-preview-view";
import { loadImportPreview } from "@/components/import/load-import-preview";

export async function ImportPreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadImportPreview(id);
  if (!data) notFound();
  return <ImportPreviewView {...data} />;
}
