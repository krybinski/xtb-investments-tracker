import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("env", () => {
  it("accepts a postgres URL", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@localhost:5433/db");
    const { env } = await import("./env");
    expect(env.DATABASE_URL).toBe("postgres://u:p@localhost:5433/db");
  });

  it("accepts the postgresql:// scheme", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@localhost/db");
    await expect(import("./env")).resolves.toBeDefined();
  });

  it("fails fast with a helpful message when the URL is missing", async () => {
    vi.stubEnv("DATABASE_URL", undefined as unknown as string);
    await expect(import("./env")).rejects.toThrow(/Missing DATABASE_URL/);
  });

  it("rejects a URL that is not a postgres one", async () => {
    vi.stubEnv("DATABASE_URL", "mysql://localhost/db");
    await expect(import("./env")).rejects.toThrow(/must start with postgres/);
  });
});
