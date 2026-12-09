import { defineConfig } from "drizzle-kit";

// A DATABASE_URL passed explicitly on the command line (e.g. for the _test database) must win over .env.
const explicitUrl = process.env.DATABASE_URL;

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
  // Migrations need a direct (non-pooled) connection; Neon provides it as DATABASE_URL_UNPOOLED.
  dbCredentials: {
    url: explicitUrl ?? process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
  strict: true,
});
