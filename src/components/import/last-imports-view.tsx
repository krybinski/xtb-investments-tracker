"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useFormat } from "@/i18n/hooks";

type LastImportsViewProps = {
  items: { accountNo: string; product: string; dateTo: Date; exportedAt: Date }[];
};

export function LastImportsView({ items }: LastImportsViewProps) {
  const t = useTranslations("import.lastImports");
  const { formatDate, formatDateTime } = useFormat();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {items.map((item) => (
            <li key={item.accountNo} className="flex flex-wrap justify-between gap-2 py-2">
              <span>
                <span className="font-medium">{item.product}</span>{" "}
                <span className="text-muted-foreground">({item.accountNo})</span>
              </span>
              <span>
                {t("dataUntil", { date: formatDate(item.dateTo) })}
                <span className="text-muted-foreground">
                  {" "}
                  · {t("valuationFrom", { date: formatDateTime(item.exportedAt) })}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
