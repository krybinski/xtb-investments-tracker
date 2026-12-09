import type { Locale } from "./config";
import type pl from "./messages/pl.json";

// Typed message keys: `t("namespace.key")` is checked against `pl.json`. `en.json` must have the same keys
// (`pnpm i18n:check`).
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof pl;
  }
}
