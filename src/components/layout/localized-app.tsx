import { NextIntlClientProvider } from "next-intl";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { AppHeader } from "@/components/layout/app-header";
import { DocumentLanguage } from "@/components/layout/document-language";
import { SkipLink } from "@/components/layout/skip-link";
import { TooltipProvider } from "@/components/ui/tooltip";

/** Everything that depends on the language. The provider hands it on to client components. */
export function LocalizedApp({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider>
      <DocumentLanguage />
      <TooltipProvider>
        <NuqsAdapter>
          <SkipLink />
          <AppHeader />
          <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
            {children}
          </main>
        </NuqsAdapter>
      </TooltipProvider>
    </NextIntlClientProvider>
  );
}
