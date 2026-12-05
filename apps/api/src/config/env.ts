import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().optional(),
  APP_URL: z.string().url().optional(),
  DATABASE_URL: z.string().optional(),
  SMTP_HOST: z.string().default("smtp.zoho.com"),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z
    .string()
    .default("SANTP EdTech Academy <noreply@santpedtechacademy.com>"),
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z
    .string()
    .default("mailto:noreply@santpedtechacademy.com"),
  PAYSTACK_SECRET_KEY: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Invalid environment variables:",
    parsed.error.flatten().fieldErrors
  );
  throw new Error("Invalid environment variables");
}

const isVercel = Boolean(process.env.VERCEL);

export const env = {
  ...parsed.data,
  CORS_ORIGIN:
    parsed.data.CORS_ORIGIN ??
    (parsed.data.NODE_ENV === "development" ? "http://localhost:3000" : ""),
  APP_URL: (
    parsed.data.APP_URL ??
    (isVercel || parsed.data.NODE_ENV === "production"
      ? "https://www.santpedtechacademy.com"
      : "http://localhost:3000")
  ).replace(/\/$/, ""),
  IS_VERCEL: isVercel,
};

export function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL || env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is required");
  }
  return url;
}

export function getSmtpConfig() {
  const host = process.env.SMTP_HOST || env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER || env.SMTP_USER;
  const pass = process.env.SMTP_PASS || env.SMTP_PASS;
  const from = process.env.SMTP_FROM || env.SMTP_FROM;

  if (!user || !pass) {
    throw new Error("SMTP_USER and SMTP_PASS environment variables are required");
  }

  return { host, port, user, pass, from };
}

export function getVapidConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || env.VAPID_PUBLIC_KEY || "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (process.env.VAPID_SUBJECT || env.VAPID_SUBJECT || "mailto:noreply@santpedtechacademy.com").trim();

  if (!publicKey || !privateKey) {
    return null;
  }

  return { publicKey, privateKey, subject };
}

export function getPaystackSecretKey(): string | null {
  const key = (
    process.env.PAYSTACK_SECRET_KEY ||
    env.PAYSTACK_SECRET_KEY ||
    ""
  ).trim();
  return key || null;
}
