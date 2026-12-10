import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import Loading from "@/app/loading";
import { HeaderAccountSwitcher } from "@/components/layout/header-account-switcher";
import { AccountContent, AccountTransitionProvider } from "@/components/layout/account-transition";
import { AppHeader } from "@/components/layout/app-header";
import { AppHeaderSkeleton } from "@/components/layout/app-header-skeleton";
import { SkipLink } from "@/components/layout/skip-link";
import { LocaleGate, LocaleProvider } from "@/i18n/locale-provider";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// `latin-ext` is needed for Polish characters (ą, ć, ę, ł, ń, ó, ś, ź, ż).
const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: {
    default: "XTB Tracker",
    template: "%s · XTB Tracker",
  },
  // The language is chosen in the browser, so tab titles and the description stay language-neutral.
  description: "XTB investments tracker (IKE and IKZE accounts) based on exported files.",
  applicationName: "XTB Tracker",
  appleWebApp: { title: "XTB Tracker", statusBarStyle: "default" },
};

// Color of the browser bar and the installed app window, matching the theme background (--background).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pl"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <LocaleProvider>
          <ThemeProvider>
            <TooltipProvider>
              <NuqsAdapter>
                <AccountTransitionProvider>
                  {/* Until the language saved in the browser is known, the header and the content show
                    skeletons. The theme provider stays outside the gate, so the theme applies at once. */}
                  <LocaleGate fallback={null}>
                    <SkipLink />
                  </LocaleGate>
                  <LocaleGate fallback={<AppHeaderSkeleton />}>
                    {/* Navigation uses usePathname, so it needs Suspense (the /import/[id] route is dynamic). */}
                    <Suspense fallback={<AppHeaderSkeleton />}>
                      <AppHeader
                        accountSwitcher={
                          <Suspense fallback={<Skeleton className="h-7 w-28" />}>
                            <HeaderAccountSwitcher />
                          </Suspense>
                        }
                      />
                    </Suspense>
                  </LocaleGate>
                  <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
                    <LocaleGate fallback={<Loading />}>
                      <AccountContent>{children}</AccountContent>
                    </LocaleGate>
                  </main>
                </AccountTransitionProvider>
              </NuqsAdapter>
            </TooltipProvider>
            <Toaster richColors position="bottom-right" />
          </ThemeProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
