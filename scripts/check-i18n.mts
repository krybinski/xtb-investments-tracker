// Verifies that every language file has exactly the same keys and placeholders as the Polish source.
// Run with `pnpm i18n:check`.
import { compareMessages, flatten } from "../src/i18n/compare";
import en from "../src/i18n/messages/en.json" with { type: "json" };
import pl from "../src/i18n/messages/pl.json" with { type: "json" };

const problems = compareMessages(pl, en);
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`i18n OK: ${flatten(pl).size} messages in both languages.`);
