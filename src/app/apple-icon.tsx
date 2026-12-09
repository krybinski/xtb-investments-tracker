import { renderAppIcon } from "@/lib/pwa/app-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS rounds the corners itself, so the background fills the whole square.
export default function AppleIcon() {
  return renderAppIcon(size.width, "full");
}
