import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import Loading from "@/app/loading";
import { AppHeaderSkeleton } from "@/components/layout/app-header-skeleton";
import { LocalizedApp } from "@/components/layout/localized-app";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { DEFAULT_LOCALE } from "@/i18n/config";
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
  // Metadata is static, so tab titles and the description stay the same in every language.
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
      lang={DEFAULT_LOCALE}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          {/* The language comes from a cookie, which only a request has: the static shell is a skeleton. */}
          <Suspense
            fallback={
              <>
                <AppHeaderSkeleton />
                <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
                  <Loading />
                </main>
              </>
            }
          >
            <LocalizedApp>{children}</LocalizedApp>
          </Suspense>
          <Toaster richColors position="bottom-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
