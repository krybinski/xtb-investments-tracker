import { LineChartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { NavLinks } from "@/components/layout/nav-links";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ROUTES } from "@/lib/routes";

/** Pages of the navigation; the keys are message keys in `nav`. */
const NAV_PAGES = ["dashboard", "investments", "dividends", "import"] as const;

export function AppHeader() {
  const t = useTranslations("nav");

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex min-h-14 w-full max-w-7xl flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 sm:flex-nowrap sm:gap-x-4 sm:py-0 sm:px-6">
        <Link
          href={ROUTES.dashboard}
          aria-label="XTB Tracker"
          className="flex items-center gap-2 font-semibold"
        >
          <LineChartIcon className="size-5" aria-hidden />
          <span className="max-sm:sr-only">XTB Tracker</span>
        </Link>
        <NavLinks
          label={t("label")}
          links={NAV_PAGES.map((page) => ({ href: ROUTES[page], label: t(page) }))}
        />
        <div className="ml-auto flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
