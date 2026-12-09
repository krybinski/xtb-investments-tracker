// Verifies that every language file has exactly the same keys and placeholders as the Polish source.
// Run with `pnpm i18n:check`.
import en from "../src/i18n/messages/en.json" with { type: "json" };
import pl from "../src/i18n/messages/pl.json" with { type: "json" };

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const result = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") result.set(path, value);
    else for (const [k, v] of flatten(value, path)) result.set(k, v);
  }
  return result;
}

/** Argument and rich-text tag names used by a message, e.g. `{count, plural, ...}` -> `count`. */
function placeholders(message: string): string {
  const names = new Set<string>();
  for (const match of message.matchAll(/\{\s*([a-zA-Z_]\w*)\s*[,}]/g)) names.add(match[1] ?? "");
  for (const match of message.matchAll(/<\/?([a-zA-Z]\w*)/g)) names.add(`<${match[1]}>`);
  return [...names].toSorted().join(",");
}

const source = flatten(pl);
const target = flatten(en);
const problems: string[] = [];

for (const [key, message] of source) {
  const other = target.get(key);
  if (other === undefined) problems.push(`en is missing "${key}"`);
  else if (placeholders(message) !== placeholders(other)) {
    problems.push(
      `placeholders differ in "${key}": pl [${placeholders(message)}] vs en [${placeholders(other)}]`,
    );
  }
}
for (const key of target.keys()) {
  if (!source.has(key)) problems.push(`en has an extra key "${key}"`);
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`i18n OK: ${source.size} messages in both languages.`);
