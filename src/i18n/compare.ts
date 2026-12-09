// Comparison of two language files: the same keys and the same placeholders. Used by `pnpm i18n:check` and by the tests.

export type MessageTree = { [key: string]: string | MessageTree };

export function flatten(tree: MessageTree, prefix = ""): Map<string, string> {
  const result = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") result.set(path, value);
    else for (const [k, v] of flatten(value, path)) result.set(k, v);
  }
  return result;
}

/** Argument and rich-text tag names used by a message, e.g. `{count, plural, ...}` -> `count`. */
export function placeholders(message: string): string {
  const names = new Set<string>();
  for (const match of message.matchAll(/\{\s*([a-zA-Z_]\w*)\s*[,}]/g)) names.add(match[1] ?? "");
  for (const match of message.matchAll(/<\/?([a-zA-Z]\w*)/g)) names.add(`<${match[1]}>`);
  return [...names].toSorted().join(",");
}

/** Problems found when `target` is compared with `source`; an empty list means they match. */
export function compareMessages(source: MessageTree, target: MessageTree): string[] {
  const from = flatten(source);
  const to = flatten(target);
  const problems: string[] = [];
  for (const [key, message] of from) {
    const other = to.get(key);
    if (other === undefined) problems.push(`en is missing "${key}"`);
    else if (placeholders(message) !== placeholders(other)) {
      problems.push(
        `placeholders differ in "${key}": pl [${placeholders(message)}] vs en [${placeholders(other)}]`,
      );
    }
  }
  for (const key of to.keys()) {
    if (!from.has(key)) problems.push(`en has an extra key "${key}"`);
  }
  return problems;
}
