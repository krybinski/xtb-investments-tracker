import type { MetadataRoute } from "next";
import { ICON_BACKGROUND, PWA_ICONS } from "@/lib/pwa/app-icon";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "XTB Tracker",
    short_name: "XTB Tracker",
    description: "Podgląd inwestycji z kont XTB (IKE i IKZE) na podstawie plików eksportu.",
    lang: "pl",
    dir: "ltr",
    categories: ["finance", "productivity"],
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: ICON_BACKGROUND,
    theme_color: ICON_BACKGROUND,
    // Osobne ikony "any" i "maskable" (nie jedna z dwoma przeznaczeniami): ikona maskowalna użyta jako "any"
    // miałaby zbędny margines. Chromium wymaga PNG 192 i 512 px, a SVG to skalowalny dodatek.
    icons: [
      ...Object.entries(PWA_ICONS).map(([name, { size, variant }]) => ({
        src: `/pwa-icons/${name}`,
        sizes: `${size}x${size}`,
        type: "image/png",
        purpose: variant === "maskable" ? ("maskable" as const) : ("any" as const),
      })),
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
