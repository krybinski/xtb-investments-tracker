import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

// In dev mode modules are reloaded (HMR), so we keep the connection in globalThis
// to avoid creating a new pool on every code change.
const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

// prepare: false because DATABASE_URL is Neon's pooled endpoint (PgBouncer in transaction mode),
// which does not support named prepared statements.
const client = globalForDb.pgClient ?? postgres(env.DATABASE_URL, { max: 10, prepare: false });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgClient = client;
}

export const db = drizzle(client, { schema });
