import { ImageResponse } from "next/og";

// App icon: a green growth line on a black background. One source for the manifest PNGs and apple-icon;
// the favicon in `src/app/icon.svg` is a simplified version (thicker line, no dot) legible at 16 px.

export const ICON_BACKGROUND = "#0a0a0a";
const ACCENT = "#22c55e";

/**
 * - `rounded`: rounded corners, for places that do not crop the icon themselves.
 * - `full`: background over the whole square; iOS and Android apply their own mask.
 * - `maskable`: like `full`, but the motif is shrunk to the safe zone (a circle of 80% diameter).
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

/** PNG icons from the manifest, served under `/pwa-icons/<name>`. */
export const PWA_ICONS = {
  "icon-192.png": { size: 192, variant: "rounded" },
  "icon-512.png": { size: 512, variant: "rounded" },
  "maskable-512.png": { size: 512, variant: "maskable" },
} as const satisfies Record<string, { size: number; variant: IconVariant }>;

export type PwaIconName = keyof typeof PWA_ICONS;

/** The icon as a PNG at the given size. */
export function renderAppIcon(size: number, variant: IconVariant): ImageResponse {
  const src = `data:image/svg+xml;base64,${Buffer.from(appIconSvg(variant)).toString("base64")}`;
  return new ImageResponse(
    // oxlint-disable-next-line nextjs/no-img-element -- ImageResponse renders a plain <img>, not next/image.
    <img src={src} width={size} height={size} alt="" />,
    { width: size, height: size },
  );
}
