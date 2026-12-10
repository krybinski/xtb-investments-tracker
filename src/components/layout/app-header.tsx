"use client";

import { LineChartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { parseAsInteger, useQueryState } from "nuqs";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", key: "dashboard" },
  { href: "/investments", key: "investments" },
  { href: "/dividends", key: "dividends" },
  { href: "/import", key: "import" },
] as const;

/** Pages that show data for the account chosen in the header. */
const ACCOUNT_PAGES = ["/", "/investments", "/dividends"];

export function AppHeader({ accountSwitcher }: { accountSwitcher: React.ReactNode }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [account] = useQueryState("account", parseAsInteger);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex min-h-14 w-full max-w-7xl flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 sm:flex-nowrap sm:gap-x-4 sm:py-0 sm:px-6">
        <Link href="/" aria-label="XTB Tracker" className="flex items-center gap-2 font-semibold">
          <LineChartIcon className="size-5" aria-hidden />
          <span className="max-sm:sr-only">XTB Tracker</span>
        </Link>
        <nav
          aria-label={t("label")}
          className="order-last flex w-full items-center gap-0.5 overflow-x-auto sm:order-none sm:w-auto sm:gap-1"
        >
          {links.map(({ href, key }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                // The selected account follows the user between the pages that use it.
                href={
                  account !== null && ACCOUNT_PAGES.includes(href)
                    ? `${href}?account=${account}`
                    : href
                }
                aria-current={active ? "page" : undefined}
                className={cn(
                  buttonVariants({ variant: active ? "secondary" : "ghost" }),
                  // Narrower on phones, so that all the items fit next to each other.
                  "max-sm:px-2",
                  !active && "text-muted-foreground",
                )}
              >
                {t(key)}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          {ACCOUNT_PAGES.includes(pathname) && accountSwitcher}
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
