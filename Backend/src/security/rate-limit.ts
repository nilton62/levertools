import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";
import type { Redis } from "ioredis";
import type { Config } from "../config.js";
import type { Logger } from "../logger.js";

function redisStore(redis: Redis | null, prefix: string) {
  if (!redis) return undefined;
  return new RedisStore({
    prefix: `rl:${prefix}:`,
    sendCommand: (command: string, ...args: string[]) =>
      redis.call(command, ...args) as Promise<RedisReply>,
  });
}

export function createRateLimiters(config: Config, redis: Redis | null, logger: Logger) {
  if (!redis) {
    logger.warn(
      config.NODE_ENV === "production"
        ? "Redis missing for rate limiting"
        : "Redis not configured; using in-memory rate limiting (development only)",
    );
  }

  function base(prefix: string) {
    const store = redisStore(redis, prefix);
    return {
      standardHeaders: "draft-8" as const,
      legacyHeaders: false,
      ...(store ? { store } : {}),
      handler: (_req: unknown, res: { status: (n: number) => any; json: (b: unknown) => any }) =>
        res.status(429).json({
          type: "https://api.levertools.com/problems/rate_limited",
          title: "Demasiados intentos",
          status: 429,
          detail: "Demasiados intentos. Espera un momento.",
          code: "rate_limited",
          message: "Demasiados intentos. Espera un momento.",
        }),
    };
  }

  const emailIpKey = (req: { ip?: string | undefined; body?: unknown }) => {
    const email = String((req.body as { email?: string } | undefined)?.email ?? "").toLowerCase();
    return `${ipKeyGenerator(req.ip ?? "0.0.0.0")}:${email}`;
  };

  return {
    login: rateLimit({
      ...base("login"),
      windowMs: 60_000,
      limit: 10,
      keyGenerator: emailIpKey,
    }),
    register: rateLimit({ ...base("register"), windowMs: 60 * 60_000, limit: 5 }),
    forgot: rateLimit({
      ...base("forgot"),
      windowMs: 15 * 60_000,
      limit: 3,
      keyGenerator: emailIpKey,
    }),
    emailSendIp: rateLimit({
      ...base("email-send-ip"),
      windowMs: 60 * 60_000,
      limit: 10,
    }),
    resendVerification: rateLimit({
      ...base("resend-verification"),
      windowMs: 15 * 60_000,
      limit: 3,
      keyGenerator: emailIpKey,
    }),
    verifyEmail: rateLimit({
      ...base("verify-email"),
      windowMs: 15 * 60_000,
      limit: 10,
      keyGenerator: emailIpKey,
    }),
    resetPassword: rateLimit({
      ...base("reset-password"),
      windowMs: 15 * 60_000,
      limit: 10,
      keyGenerator: emailIpKey,
    }),
    aiLanding: rateLimit({ ...base("ai-landing"), windowMs: 60_000, limit: 5 }),
    aiBlock: rateLimit({ ...base("ai-block"), windowMs: 60_000, limit: 20 }),
    aiReference: rateLimit({ ...base("ai-reference"), windowMs: 60_000, limit: 10 }),
    publish: rateLimit({ ...base("publish"), windowMs: 60 * 60_000, limit: 60 }),
    domainVerify: rateLimit({ ...base("domain-verify"), windowMs: 60 * 60_000, limit: 600 }),
    api: rateLimit({ ...base("api"), windowMs: 60_000, limit: 300 }),
    publicLead: rateLimit({ ...base("public-lead"), windowMs: 60_000, limit: 30 }),
    publicOrder: rateLimit({ ...base("public-order"), windowMs: 60_000, limit: 10 }),
  };
}

export type RateLimiters = ReturnType<typeof createRateLimiters>;
