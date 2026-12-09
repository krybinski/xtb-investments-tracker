"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { pluralPl } from "@/lib/format";

/** Shows a toast after the import is approved (`/?imported=N`), then clears the parameter from the URL. */
export function ImportedToast() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const imported = searchParams.get("imported");

  useEffect(() => {
    if (imported === null) return;
    const n = Number(imported);
    if (Number.isInteger(n) && n >= 0) {
      // A fixed id prevents a double toast (e.g. strict mode in development).
      toast.success(
        n === 0
          ? "Zaktualizowano wycenę pozycji otwartych"
          : `Dodano ${n} ${pluralPl(n, "rekord", "rekordy", "rekordów")}`,
        { id: "import-result" },
      );
    }
    router.replace("/", { scroll: false });
  }, [imported, router]);

  return null;
}
