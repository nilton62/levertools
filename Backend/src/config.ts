import { existsSync } from "node:fs";
import { z } from "zod";

// Load .env only for local development; Docker/platform inject env directly.
if (process.env.NODE_ENV !== "production" && existsSync(".env")) {
  process.loadEnvFile(".env");
}

const booleanString = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().max(65535).default(3000),
    DB_DRIVER: z.enum(["pglite", "postgres"]).optional(),
    DATABASE_URL: z.string().min(1).optional(),
    PGLITE_DATA_DIR: z.string().default(".data/pglite"),
    SESSION_SECRET: z.string().min(32).optional(),
    CSRF_SECRET: z.string().min(32).optional(),
    ENCRYPTION_KEY_B64: z.string().optional(),
    PUBLIC_APP_URL: z.string().url().default("http://localhost:5173"),
    PUBLIC_API_URL: z.string().url().default("http://localhost:3000"),
    PLATFORM_DOMAIN: z.string().default("app.levertools.com"),
    CNAME_TARGET: z.string().default("cname.levertools.com"),
    APEX_IP: z.string().optional(),
    PUBLISH_DRIVER: z.enum(["mock", "aws"]).default("mock"),
    AWS_REGION: z.string().min(1).default("us-east-2"),
    S3_FUNNELS_BUCKET: z.string().optional(),
    S3_ASSETS_BUCKET: z.string().optional(),
    CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID: z.string().optional(),
    CLOUDFRONT_CONNECTION_GROUP_ID: z.string().optional(),
    CLOUDFRONT_ROUTING_ENDPOINT: z.string().min(1).default("d2jaddnmqjwjus.cloudfront.net"),
    CLOUDFRONT_PLATFORM_DOMAIN: z.string().min(1).default("levertools-sand.website"),
    CORS_ORIGINS: z
      .string()
      .default("http://localhost:5173,http://127.0.0.1:5173"),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    REDIS_URL: z.string().optional(),
    CSRF_ENABLED: booleanString.optional(),
    SEED_DEMO: booleanString.optional(),
    AI_PROVIDER: z.enum(["mock", "openai", "deepseek"]).default("mock"),
    OPENAI_API_KEY: z.string().optional(),
    BUILDER_IA_DEEPSEEK: z.string().min(1).optional(),
    AI_MODEL: z.string().optional(),
    SMTP_URL: z.string().optional(),
    MAIL_TRANSPORT: z.enum(["resend", "smtp", "disabled"]).optional(),
    RESEND_API_KEY: z.string().min(1).optional(),
    MAIL_FROM: z.string().min(3).default("no-reply@levertools.com"),
    MAIL_REPLY_TO: z.string().trim().email().max(254).optional(),
    DOMAIN_VERIFICATION_MODE: z.enum(["dns", "mock"]).default("dns"),
    INTEGRATION_MODE: z.enum(["mock", "oauth"]).default("mock"),
    ADCOMBO_API_BASE_URL: z.string().url().default("https://api.adcombo.com"),
    SESSION_TTL_DAYS: z.coerce.number().int().positive().default(7),
    SESSION_IDLE_MINUTES: z.coerce.number().int().positive().default(30),
  })
  .superRefine((value, ctx) => {
    const production = value.NODE_ENV === "production";
    const driver = value.DB_DRIVER ?? (value.DATABASE_URL ? "postgres" : "pglite");
    if (production && driver !== "postgres") {
      ctx.addIssue({ code: "custom", path: ["DB_DRIVER"], message: "Production requires postgres" });
    }
    if (driver === "postgres" && !value.DATABASE_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "DATABASE_URL is required for postgres",
      });
    }
    if (production) {
      if (!value.SESSION_SECRET) {
        ctx.addIssue({ code: "custom", path: ["SESSION_SECRET"], message: "Required in production" });
      }
      if (!value.CSRF_SECRET) {
        ctx.addIssue({ code: "custom", path: ["CSRF_SECRET"], message: "Required in production" });
      }
      if (value.PUBLISH_DRIVER !== "aws") {
        ctx.addIssue({
          code: "custom",
          path: ["PUBLISH_DRIVER"],
          message: "Production requires PUBLISH_DRIVER=aws",
        });
      }
    }
    if (value.PUBLISH_DRIVER === "aws") {
      for (const field of [
        "S3_FUNNELS_BUCKET",
        "S3_ASSETS_BUCKET",
        "CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID",
        "CLOUDFRONT_CONNECTION_GROUP_ID",
      ] as const) {
        if (!value[field]) {
          ctx.addIssue({
            code: "custom",
            path: [field],
            message: "Required when PUBLISH_DRIVER=aws",
          });
        }
      }
    }
    if (value.AI_PROVIDER === "openai" && !value.OPENAI_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["OPENAI_API_KEY"],
        message: "Required when AI_PROVIDER=openai",
      });
    }
    if (value.AI_PROVIDER === "deepseek" && !value.BUILDER_IA_DEEPSEEK) {
      ctx.addIssue({
        code: "custom",
        path: ["BUILDER_IA_DEEPSEEK"],
        message: "Required when AI_PROVIDER=deepseek",
      });
    }
    const mailTransport =
      value.MAIL_TRANSPORT ??
      (value.RESEND_API_KEY ? "resend" : value.SMTP_URL ? "smtp" : "disabled");
    if (mailTransport === "resend" && !value.RESEND_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["RESEND_API_KEY"],
        message: "Required when MAIL_TRANSPORT=resend",
      });
    }
    if (mailTransport === "smtp" && !value.SMTP_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["SMTP_URL"],
        message: "Required when MAIL_TRANSPORT=smtp",
      });
    }
    if (production && mailTransport === "disabled") {
      ctx.addIssue({
        code: "custom",
        path: ["MAIL_TRANSPORT"],
        message: "Production requires MAIL_TRANSPORT=resend",
      });
    }
  });

export type MailTransport = "resend" | "smtp" | "disabled";

export type Config = Omit<z.infer<typeof envSchema>, "SESSION_SECRET" | "CSRF_SECRET" | "MAIL_TRANSPORT"> & {
  DB_DRIVER: "pglite" | "postgres";
  MAIL_TRANSPORT: MailTransport;
  CSRF_ENABLED: boolean;
  SEED_DEMO: boolean;
  SESSION_SECRET: string;
  CSRF_SECRET: string;
};

export function loadConfig(overrides: Record<string, string | undefined> = {}): Config {
  const parsed = envSchema.parse({ ...process.env, ...overrides });
  const driver = parsed.DB_DRIVER ?? (parsed.DATABASE_URL ? "postgres" : "pglite");
  const devDefault = parsed.NODE_ENV !== "production";
  const mailTransport: MailTransport =
    parsed.MAIL_TRANSPORT ??
    (parsed.RESEND_API_KEY ? "resend" : parsed.SMTP_URL ? "smtp" : "disabled");
  return {
    ...parsed,
    DB_DRIVER: driver,
    MAIL_TRANSPORT: mailTransport,
    CSRF_ENABLED: parsed.CSRF_ENABLED ?? !devDefault,
    SEED_DEMO: parsed.SEED_DEMO ?? devDefault,
    SESSION_SECRET: parsed.SESSION_SECRET ?? "dev-session-secret-change-me-32-bytes",
    CSRF_SECRET: parsed.CSRF_SECRET ?? "dev-csrf-secret-change-me-32-bytes",
    PUBLIC_API_URL: parsed.PUBLIC_API_URL.replace(/\/+$/, ""),
    CLOUDFRONT_ROUTING_ENDPOINT: parsed.CLOUDFRONT_ROUTING_ENDPOINT
      .replace(/^https?:\/\//i, "")
      .replace(/\/+$/, "")
      .replace(/\.$/, "")
      .toLowerCase(),
    CLOUDFRONT_PLATFORM_DOMAIN: parsed.CLOUDFRONT_PLATFORM_DOMAIN.replace(/\.$/, "").toLowerCase(),
  };
}

export const config = loadConfig();
