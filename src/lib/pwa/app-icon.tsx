import { ImageResponse } from "next/og";

// Ikona aplikacji: zielona linia wzrostu na czarnym tle. Jedno źródło dla PNG z manifestu i apple-icon;
// favicon w `src/app/icon.svg` to uproszczona wersja (grubsza linia, bez kropki) czytelna przy 16 px.

export const ICON_BACKGROUND = "#0a0a0a";
const ACCENT = "#22c55e";

/**
 * - `rounded`: zaokrąglone rogi, do miejsc, które same nie przycinają ikony.
 * - `full`: tło na cały kwadrat; iOS i Android same nakładają maskę.
 * - `maskable`: jak `full`, ale motyw zmniejszony do strefy bezpiecznej (koło o średnicy 80%).
 */
export type IconVariant = "rounded" | "full" | "maskable";

export function appIconSvg(variant: IconVariant): string {
  const radius = variant === "rounded" ? 112 : 0;
  const scale = variant === "maskable" ? 0.8 : 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="${radius}" fill="${ICON_BACKGROUND}"/>
<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
<polyline points="104,360 200,272 280,312 408,168" fill="none" stroke="${ACCENT}" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="408" cy="168" r="30" fill="${ACCENT}"/>
</g>
</svg>`;
}

/** Ikony PNG z manifestu, serwowane pod `/pwa-icons/<nazwa>`. */
export const PWA_ICONS = {
  "icon-192.png": { size: 192, variant: "rounded" },
  "icon-512.png": { size: 512, variant: "rounded" },
  "maskable-512.png": { size: 512, variant: "maskable" },
} as const satisfies Record<string, { size: number; variant: IconVariant }>;

export type PwaIconName = keyof typeof PWA_ICONS;

/** Ikona jako PNG w zadanym rozmiarze. */
export function renderAppIcon(size: number, variant: IconVariant): ImageResponse {
  const src = `data:image/svg+xml;base64,${Buffer.from(appIconSvg(variant)).toString("base64")}`;
  return new ImageResponse(
    // oxlint-disable-next-line nextjs/no-img-element -- ImageResponse renderuje zwykły <img>, a nie next/image.
    <img src={src} width={size} height={size} alt="" />,
    { width: size, height: size },
  );
}
