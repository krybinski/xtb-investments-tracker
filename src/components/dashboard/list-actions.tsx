"use client";

import { ArrowUpDownIcon, FilterXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useInvestmentsParams } from "./investments-params";

/** Back to the default order; shown only while the table is sorted by a column. */
export function ResetSortButton() {
  const t = useTranslations("investments");
  const { params, setParams } = useInvestmentsParams();
  if (params.sort === null) return null;
  return (
    <div className="flex justify-end">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setParams({ sort: null, dir: null, page: null })}
      >
        <ArrowUpDownIcon aria-hidden data-icon="inline-start" />
        {t("resetSort")}
      </Button>
    </div>
  );
}

export function ClearFiltersButton() {
  const t = useTranslations("investments");
  const { setParams } = useInvestmentsParams();
  return (
    <Button variant="outline" onClick={() => setParams({ q: null, status: null, page: null })}>
      <FilterXIcon aria-hidden data-icon="inline-start" />
      {t("clearFilters")}
    </Button>
  );
}
