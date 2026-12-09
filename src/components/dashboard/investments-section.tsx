"use client";

import { ArrowUpDownIcon, FilterXIcon, SearchXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { InvestmentsPage } from "@/lib/portfolio/query";
import { InvestmentsTable } from "./investments-table";
import { InvestmentsToolbar } from "./investments-toolbar";
import { TablePagination } from "./table-pagination";
import { useInvestmentsParams } from "./use-investments-params";
import { usePersistedTableSettings } from "./use-persisted-table-settings";

type InvestmentsSectionProps = {
  page: InvestmentsPage;
  showAccount: boolean;
};

export function InvestmentsSection({ page, showAccount }: InvestmentsSectionProps) {
  const t = useTranslations("investments");
  const { params, setParams, isPending } = useInvestmentsParams();
  usePersistedTableSettings();
  const filtered = params.q !== "" || params.status !== "all";

  return (
    <section aria-labelledby="investments-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="investments-heading" className="text-lg font-semibold tracking-tight">
          {t("title")}
        </h2>
        {params.sort !== null && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setParams({ sort: null, dir: null, page: null })}
          >
            <ArrowUpDownIcon aria-hidden data-icon="inline-start" />
            {t("resetSort")}
          </Button>
        )}
      </div>
      <InvestmentsToolbar counts={page.counts} />
      {page.total === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <SearchXIcon className="size-7 text-muted-foreground" aria-hidden />
            <p className="text-sm text-muted-foreground">
              {params.q === "" ? t("empty") : t("emptySearch", { query: params.q })}
            </p>
            {filtered && (
              <Button
                variant="outline"
                onClick={() => setParams({ q: null, status: null, page: null })}
              >
                <FilterXIcon aria-hidden data-icon="inline-start" />
                {t("clearFilters")}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <InvestmentsTable
          rows={page.rows}
          showAccount={showAccount}
          isPending={isPending}
          sort={params.sort}
          sortDir={params.dir}
          onSort={(sort, dir) => setParams({ sort, dir: dir === "asc" ? null : dir, page: null })}
        />
      )}
      <TablePagination page={page} />
    </section>
  );
}
