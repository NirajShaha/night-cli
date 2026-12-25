import { z } from "zod";

const isPostgresUrl = (value: string) =>
  value.startsWith("postgres://") || value.startsWith("postgresql://");

export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),

  DATABASE_URL: z
    .string({ error: "is required" })
    .min(1, "is required")
    .refine(isPostgresUrl, "must be a Postgres URL (postgres:// or postgresql://)"),

  CLERK_SECRET_KEY: z.string({ error: "is required" }).min(1, "is required"),
  CLERK_PUBLISHABLE_KEY: z.string({ error: "is required" }).min(1, "is required"),

  POLAR_ACCESS_TOKEN: z.string({ error: "is required" }).min(1, "is required"),
  POLAR_PRODUCT_ID: z.string({ error: "is required" }).min(1, "is required"),
  POLAR_CREDITS_METER_ID: z.string({ error: "is required" }).min(1, "is required"),
  POLAR_SERVER: z.enum(["sandbox", "production"]).default("sandbox"),

  // Optional: a model that needs a missing AI key fails with a clear error when used.
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  GROQ_GEMINI_KEY: z.string().optional(),

  // Comma-separated browser origins allowed to call the API (the web dashboard).
  CORS_ORIGIN: z.string().optional(),

  // Optional observability: Sentry for API errors (release = Render git SHA).
  SENTRY_DSN: z.string().optional(),
  SENTRY_ENVIRONMENT: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid environment variables:\n${details}\nCheck .env.example for the expected names.`,
    );
  }

  return result.data;
}

export function parseCorsOrigins(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}
