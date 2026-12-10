import { SearchXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";
import { StatusFilter, type InvestmentsPage, type InvestmentsQuery } from "@/lib/portfolio/query";
import { serializeInvestmentsParams } from "@/lib/portfolio/search-params";
import { InvestmentsParamsProvider } from "./investments-params";
import { InvestmentsTable } from "./investments-table";
import { InvestmentsToolbar } from "./investments-toolbar";
import { ClearFiltersButton, ResetSortButton } from "./list-actions";
import { TablePagination } from "./table-pagination";

interface InvestmentsSectionProps {
  query: InvestmentsQuery;
  page: InvestmentsPage;
  showAccount: boolean;
}

export function InvestmentsSection({ query, page, showAccount }: InvestmentsSectionProps) {
  const t = useTranslations("investments");
  const filtered = query.q !== "" || query.status !== StatusFilter.All;
  const { rows, counts, ...pagination } = page;

  return (
    <InvestmentsParamsProvider>
      <section aria-label={t("title")} className="space-y-3">
        <ResetSortButton />
        <InvestmentsToolbar counts={counts} />
        {page.total === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <SearchXIcon className="size-7 text-muted-foreground" aria-hidden />
              <p className="text-sm text-muted-foreground">
                {query.q === "" ? t("empty") : t("emptySearch", { query: query.q })}
              </p>
              {filtered && <ClearFiltersButton />}
            </CardContent>
          </Card>
        ) : (
          <InvestmentsTable
            rows={rows}
            showAccount={showAccount}
            search={serializeInvestmentsParams(query)}
          />
        )}
        <TablePagination {...pagination} />
      </section>
    </InvestmentsParamsProvider>
  );
}
