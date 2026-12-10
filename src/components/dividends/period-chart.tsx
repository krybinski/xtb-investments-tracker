"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Money } from "@/components/common/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BarChart, type Bar } from "./bar-chart";

interface PeriodChartProps {
  title: string;
  bars: Bar[];
  /** Offers the same figures as a table (the months of a year). */
  withTable: boolean;
}

export function PeriodChart({ title, bars, withTable }: PeriodChartProps) {
  const t = useTranslations("dividends");
  const [tableOpen, setTableOpen] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <BarChart bars={bars} label={title} />
        {withTable && (
          <>
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={tableOpen}
              onClick={() => setTableOpen((open) => !open)}
            >
              {tableOpen ? t("hideTable") : t("showTable")}
            </Button>
            {tableOpen && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("month")}</TableHead>
                    <TableHead className="text-right">{t("sum")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bars.map((bar) => (
                    <TableRow key={bar.key}>
                      <TableCell>{bar.label}</TableCell>
                      <TableCell className="text-right">
                        <Money value={bar.value} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
