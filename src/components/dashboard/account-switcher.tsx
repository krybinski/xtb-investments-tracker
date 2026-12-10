"use client";

import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAccountTransition } from "@/components/layout/account-transition";
import { useInvestmentsParams } from "./use-investments-params";

const ALL = "all";

type AccountSwitcherProps = {
  accounts: { id: number; product: string }[];
};

/** Account selection in the header; it lives in the URL (`?account=`), so every page can read it. */
export function AccountSwitcher({ accounts }: AccountSwitcherProps) {
  const t = useTranslations("account");
  const { params, setParams } = useInvestmentsParams();
  const { isPending, startTransition } = useAccountTransition();
  // An unknown account id from the URL is treated as “all accounts”.
  const active = accounts.some((a) => a.id === params.account) ? params.account : null;
  const items = [
    { value: ALL, label: t("all") },
    ...accounts.map((a) => ({ value: String(a.id), label: a.product })),
  ];

  return (
    <Select
      items={items}
      value={active === null ? ALL : String(active)}
      disabled={isPending}
      onValueChange={(value) =>
        setParams(
          { account: value === null || value === ALL ? null : Number(value), page: null },
          { startTransition },
        )
      }
    >
      <SelectTrigger size="sm" aria-label={t("label")} className="min-w-28">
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
  );
}
