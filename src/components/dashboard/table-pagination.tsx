"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFormat } from "@/i18n/hooks";
import { PAGE_SIZES, type InvestmentsPage, type PageSize } from "@/lib/portfolio/query";
import { useInvestmentsParams } from "./investments-params";

/** Page numbers to show: first, last and neighbors of the current one, with gaps as `null` (ellipsis). */
export function visiblePages(page: number, pageCount: number): (number | null)[] {
  const wanted = new Set([1, pageCount, page - 1, page, page + 1]);
  const pages = [...wanted].filter((n) => n >= 1 && n <= pageCount).toSorted((a, b) => a - b);
  const result: (number | null)[] = [];
  for (const [i, n] of pages.entries()) {
    if (i > 0 && n - pages[i - 1] > 1) result.push(null);
    result.push(n);
  }
  return result;
}

type TablePaginationProps = Pick<InvestmentsPage, "page" | "pageCount" | "pageSize" | "total">;

export function TablePagination(page: TablePaginationProps) {
  const t = useTranslations("pagination");
  const { formatInteger } = useFormat();
  const { setParams } = useInvestmentsParams();
  const from = page.total === 0 ? 0 : (page.page - 1) * page.pageSize + 1;
  const to = Math.min(page.page * page.pageSize, page.total);
  const goTo = (n: number) => setParams({ page: n === 1 ? null : n });
  const pageSizes = PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }));

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span id="page-size-label">{t("pageSize")}</span>
        <Select
          items={pageSizes}
          value={String(page.pageSize)}
          onValueChange={(value) => setParams({ size: Number(value) as PageSize, page: null })}
        >
          <SelectTrigger size="sm" aria-labelledby="page-size-label">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {pageSizes.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span aria-live="polite" className="tabular-nums">
          {t("range", {
            from: formatInteger(from),
            to: formatInteger(to),
            total: formatInteger(page.total),
          })}
        </span>
      </div>

      {page.pageCount > 1 && (
        <nav
          aria-label={t("label")}
          className="flex items-center justify-between gap-1 sm:justify-start"
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("previous")}
            disabled={page.page <= 1}
            onClick={() => goTo(page.page - 1)}
          >
            <ChevronLeftIcon aria-hidden />
          </Button>
          {visiblePages(page.page, page.pageCount).map((n, i) =>
            n === null ? (
              <span
                key={`gap-${i}`}
                aria-hidden
                className="px-1 text-muted-foreground max-sm:hidden"
              >
                …
              </span>
            ) : (
              <Button
                key={n}
                variant={n === page.page ? "outline" : "ghost"}
                size="icon"
                aria-label={t("page", { n })}
                aria-current={n === page.page ? "page" : undefined}
                className="max-sm:hidden"
                onClick={() => goTo(n)}
              >
                {n}
              </Button>
            ),
          )}
          <span className="text-sm text-muted-foreground tabular-nums sm:hidden">
            {page.page} / {page.pageCount}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("next")}
            disabled={page.page >= page.pageCount}
            onClick={() => goTo(page.page + 1)}
          >
            <ChevronRightIcon aria-hidden />
          </Button>
        </nav>
      )}
    </div>
  );
}
