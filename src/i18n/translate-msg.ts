import type { Msg } from "@/lib/message";

type Translate = (key: string, values?: Record<string, unknown>) => string;

/**
 * Translates a message the server returned as a key plus values (`serverMessages` namespace).
 * The `issues` value (`number:amount;missing:ticker`) is expanded into readable text first.
 */
export function translateMsg(t: Translate, message: Msg): string {
  const values = { ...message.values };
  if (typeof values.issues === "string") {
    values.issues = values.issues
      .split(";")
      .map((issue) => {
        const [problem = "", field = ""] = issue.split(":");
        return t(`issues.${problem}`, { field: t(`fields.${field}`) });
      })
      .join(", ");
  }
  return t(message.key, values);
}
