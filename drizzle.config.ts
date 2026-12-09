import { defineConfig } from "drizzle-kit";

// drizzle-kit does not read .env on its own (Node 24 has process.loadEnvFile built in).
try {
  process.loadEnvFile(".env");
} catch {
  // no .env: variables may come from the environment
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
});
