import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "./messages/en.json";
import pl from "./messages/pl.json";

// The server returns message KEYS and the browser translates them (see src/lib/message.ts). A key that is used on
// the server but missing in a language file would show up as a raw key (or throw) only when that error happens, so
// this test finds them statically.

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !path.includes("/testing")
      ? [path]
      : [];
  });
}

const sources = sourceFiles("src").map((path) => ({ path, text: readFileSync(path, "utf8") }));

/** String literals on lines that build a server message. */
function usedKeys(pattern: RegExp): Set<string> {
  const keys = new Set<string>();
  for (const { text } of sources) {
    for (const line of text.split("\n")) {
      if (!pattern.test(line)) continue;
      // Comparisons (`status === "confirmed"`) are conditions, not keys.
      const withoutComparisons = line.replace(/[=!]==?\s*"[^"]*"/g, "");
      for (const match of withoutComparisons.matchAll(/"([a-zA-Z][\w-]*)"/g)) keys.add(match[1]);
    }
  }
  return keys;
}

const languages = { pl: pl.serverMessages, en: en.serverMessages } as const;

describe.each(Object.entries(languages))("serverMessages (%s)", (_lang, messages) => {
  const top = messages as Record<string, unknown>;
  const warnings = messages.warnings as Record<string, string>;
  const checks = messages.checks as Record<string, string>;

  it("has a text for every message key the server code builds", () => {
    const keys = [...usedKeys(/\bmsg\(|new XtbParseError\(/)].filter((k) => k !== "msg");
    // Dynamic keys (`warnings.${code}`) are checked below.
    expect(keys.length).toBeGreaterThan(10);
    for (const key of keys) {
      expect(typeof top[key], `missing serverMessages.${key}`).toBe("string");
    }
  });

  it("has a text for every parse warning code", () => {
    const codes = usedKeys(/^\s*code: "/);
    expect(codes.size).toBeGreaterThan(3);
    for (const code of codes) {
      if (code === "code") continue;
      expect(warnings[code], `missing serverMessages.warnings.${code}`).toBeTypeOf("string");
    }
  });

  it("has a text for every integrity check id", () => {
    for (const id of ["cash-total", "closed-total", "open-value", "open-profit"]) {
      expect(checks[id], `missing serverMessages.checks.${id}`).toBeTypeOf("string");
    }
  });

  it("explains every validation issue and field the normalizer can report", () => {
    const text = readFileSync("src/lib/xtb/normalize.ts", "utf8");
    const issues = messages.issues as Record<string, string>;
    const fields = messages.fields as Record<string, string>;
    for (const [, problem, field] of text.matchAll(/`?"?(number|missing|date):(\w+)"?/g)) {
      expect(issues[problem], `missing issues.${problem}`).toBeTypeOf("string");
      expect(fields[field], `missing fields.${field}`).toBeTypeOf("string");
    }
  });

  it("has no unused top-level keys", () => {
    const all = sources.map((s) => s.text).join("\n");
    for (const [key, value] of Object.entries(top)) {
      if (typeof value !== "string") continue;
      expect(all.includes(`"${key}"`), `unused serverMessages.${key}`).toBe(true);
    }
  });
});
