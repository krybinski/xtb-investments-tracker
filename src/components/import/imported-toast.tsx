"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { toast } from "sonner";

/** Shows a toast after the import is approved (`/?imported=N`), then clears the parameter from the URL. */
export function ImportedToast() {
  const t = useTranslations("importedToast");
  const searchParams = useSearchParams();
  const router = useRouter();
  const imported = searchParams.get("imported");

  useEffect(() => {
    if (imported === null) return;
    const n = Number(imported);
    if (Number.isInteger(n) && n >= 0) {
      // A fixed id prevents a double toast (e.g. strict mode in development).
      toast.success(n === 0 ? t("valuationOnly") : t("added", { count: n }), {
        id: "import-result",
      });
    }
    router.replace("/", { scroll: false });
  }, [imported, router, t]);

  return null;
}
