import type { MetadataRoute } from "next";
import { ICON_BACKGROUND, PWA_ICONS } from "@/lib/pwa/app-icon";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "XTB Tracker",
    short_name: "XTB Tracker",
    description: "XTB investments tracker (IKE and IKZE accounts) based on exported files.",
    lang: "pl",
    dir: "ltr",
    categories: ["finance", "productivity"],
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: ICON_BACKGROUND,
    theme_color: ICON_BACKGROUND,
    // Separate "any" and "maskable" icons (not one icon with two purposes): a maskable icon used as "any"
    // would have needless padding. Chromium requires PNGs at 192 and 512 px; the SVG is a scalable extra.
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
