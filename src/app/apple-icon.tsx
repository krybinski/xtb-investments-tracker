import { renderAppIcon } from "@/lib/pwa/app-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS sam zaokrągla rogi, więc tło wypełnia cały kwadrat.
export default function AppleIcon() {
  return renderAppIcon(size.width, "full");
}
