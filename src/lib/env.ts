import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z
    .string({ error: "Brak DATABASE_URL. Skopiuj .env.example do .env." })
    .refine((v) => /^postgres(ql)?:\/\//.test(v), "DATABASE_URL musi zaczynać się od postgres://"),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
  throw new Error(`Nieprawidłowa konfiguracja środowiska: ${details}`);
}

export const env = parsed.data;
