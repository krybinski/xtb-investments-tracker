"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { pluralPl } from "@/lib/format";

/** Pokazuje toast po zatwierdzeniu importu (`/?imported=N`), a potem czyści parametr z adresu. */
export function ImportedToast() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const imported = searchParams.get("imported");

  useEffect(() => {
    if (imported === null) return;
    const n = Number(imported);
    if (Number.isInteger(n) && n >= 0) {
      // Stałe id chroni przed podwójnym toastem (np. strict mode w trybie deweloperskim).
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
