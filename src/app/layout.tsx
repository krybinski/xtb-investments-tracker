import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { AppHeader } from "@/components/layout/app-header";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// `latin-ext` jest potrzebny do polskich znaków (ą, ć, ę, ł, ń, ó, ś, ź, ż).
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
  description: "Podgląd inwestycji z kont XTB (IKE i IKZE) na podstawie plików eksportu.",
  applicationName: "XTB Tracker",
  appleWebApp: { title: "XTB Tracker", statusBarStyle: "default" },
};

// Kolor paska przeglądarki i okna zainstalowanej aplikacji, zgodny z tłem motywu (--background).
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
        <ThemeProvider>
          <TooltipProvider>
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:ring-3 focus:ring-ring/50"
            >
              Przejdź do treści
            </a>
            {/* Nawigacja używa usePathname, więc wymaga Suspense (trasa /import/[id] jest dynamiczna). */}
            <Suspense fallback={<div className="h-14 border-b" />}>
              <AppHeader />
            </Suspense>
            <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
              <NuqsAdapter>{children}</NuqsAdapter>
            </main>
          </TooltipProvider>
          <Toaster richColors position="bottom-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
