import { LastImportsView } from "@/components/import/last-imports-view";
import { getLastImports } from "@/lib/import/service";

/** How far the data in the database reaches, so the next export starts no later than where the previous one ended. */
export async function LastImports() {
  const last = await getLastImports();
  if (last.length === 0) return null;
  return <LastImportsView items={last} />;
}
