import type { Locale } from "../config";
import en from "./en.json";
import pl from "./pl.json";

export const MESSAGES: Record<Locale, typeof pl> = { pl, en };
