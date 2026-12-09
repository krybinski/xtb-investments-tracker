"use client";

import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useInvestmentsParams } from "./use-investments-params";

const ALL = "all";

type AccountSwitcherProps = {
  accounts: { id: number; product: string }[];
  /** Account active on the server side (after validation), so an unknown id from the URL does not break the view. */
  activeId: number | null;
};

export function AccountSwitcher({ accounts, activeId }: AccountSwitcherProps) {
  const t = useTranslations("account");
  const { setParams, isPending } = useInvestmentsParams();
  const items = [
    { value: ALL, label: t("all") },
    ...accounts.map((a) => ({ value: String(a.id), label: a.product })),
  ];

  return (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <span id="account-label" className="text-sm text-muted-foreground">
        {t("label")}
      </span>
      <Select
        items={items}
        value={activeId === null ? ALL : String(activeId)}
        disabled={isPending}
        onValueChange={(value) =>
          setParams({ account: value === null || value === ALL ? null : Number(value), page: null })
        }
      >
        <SelectTrigger aria-labelledby="account-label" className="min-w-40 max-sm:flex-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
