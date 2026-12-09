import { defineConfig } from "drizzle-kit";

// drizzle-kit nie czyta .env samodzielnie (Node 24 ma wbudowane process.loadEnvFile).
try {
  process.loadEnvFile(".env");
} catch {
  // brak .env: zmienne mogą pochodzić ze środowiska
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
});
