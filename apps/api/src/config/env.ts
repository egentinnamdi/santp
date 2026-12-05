import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().optional(),
  DATABASE_URL: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Invalid environment variables:",
    parsed.error.flatten().fieldErrors
  );
  throw new Error("Invalid environment variables");
}

export const env = {
  ...parsed.data,
  CORS_ORIGIN:
    parsed.data.CORS_ORIGIN ??
    (parsed.data.NODE_ENV === "development" ? "http://localhost:3000" : ""),
  IS_VERCEL: Boolean(process.env.VERCEL),
};

export function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL || env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is required");
  }
  return url;
}
