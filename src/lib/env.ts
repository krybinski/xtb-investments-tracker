import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z
    .string({ error: "Missing DATABASE_URL. Run `neon env pull` or copy .env.example to .env." })
    .refine((v) => /^postgres(ql)?:\/\//.test(v), "DATABASE_URL must start with postgres://"),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = parsed.data;
