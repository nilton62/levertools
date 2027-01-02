import { randomUUID } from "node:crypto";
import type { Express, NextFunction, Request, Response } from "express";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { Redis } from "ioredis";
import type { Config } from "./config.js";
import { createLogger } from "./logger.js";
import { createDatabase, type AppDatabase } from "./db/index.js";
import { runMigrations } from "./db/migrate.js";
import { seedDatabase } from "./db/seed.js";
import { syncSkills } from "./db/sync-skills.js";
import { createMailer, type Mailer } from "./mail.js";
import { createCsrf } from "./security/csrf.js";
import { createRateLimiters } from "./security/rate-limit.js";
import { authRoutes } from "./auth/routes.js";
import { resolveSession } from "./auth/session.js";
import { funnelRoutes } from "./modules/funnels/routes.js";
import { domainRoutes } from "./modules/domains/routes.js";
import { integrationRoutes } from "./modules/integrations/routes.js";
import { settingsRoutes } from "./modules/settings/routes.js";
import { dashboardRoutes } from "./modules/dashboard/routes.js";
import { aiRoutes } from "./modules/ai/routes.js";
import { publicApiRoutes, publicPageHandler } from "./modules/public/routes.js";
import { healthRoutes } from "./modules/health/routes.js";
import { errorHandler, notFoundHandler } from "./errors.js";
import { openApiDocument } from "./openapi.js";
import { createPublishingProvider } from "./modules/publishing/provider-factory.js";
import type { PublishingProvider } from "./modules/publishing/provider.js";

export interface AppContext {
  app: Express;
  database: AppDatabase;
  redis: Redis | null;
  config: Config;
  publisher: PublishingProvider;
  close(): Promise<void>;
}

async function createRedis(config: Config) {
  if (!config.REDIS_URL) return null;
  const redis = new Redis(config.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
    enableOfflineQueue: false,
  });
  try {
    await redis.connect();
    return redis;
  } catch {
    await redis.quit().catch(() => undefined);
    return null;
  }
}

export async function createApp(
  config: Config,
  options: { mailer?: Mailer } = {},
): Promise<AppContext> {
  const logger = createLogger(config);
  const database = await createDatabase(config);
  await runMigrations(database, logger);
  if (config.SEED_DEMO) await seedDatabase(database, logger);
  await syncSkills(database, logger);
  const redis = await createRedis(config);
  const mailer = options.mailer ?? createMailer(config, logger);
  const csrf = createCsrf(config);
  const limiters = createRateLimiters(config, redis, logger);
  const publisher = createPublishingProvider(config, logger);

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.TRUST_PROXY);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req: Request) => {
        const incoming = req.headers["x-request-id"];
        return typeof incoming === "string" && /^[A-Za-z0-9._-]{1,128}$/.test(incoming)
          ? incoming
          : randomUUID();
      },
    }),
  );
  app.use(helmet());
  const allowedOrigins = new Set([
    ...config.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean),
    new URL(config.PUBLIC_APP_URL).origin,
  ]);
  app.use(
    cors((req, callback) => {
      const publicApi = req.path.startsWith("/api/public/") || req.path === "/api/public";
      const origin = req.headers.origin;
      callback(null, {
        origin: publicApi ? true : Boolean(!origin || allowedOrigins.has(origin)),
        credentials: !publicApi,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "X-CSRF-Token", "X-Request-Id", "Idempotency-Key"],
        exposedHeaders: ["X-Request-Id", "Retry-After"],
      });
    }),
  );
  app.use(cookieParser());
  app.use(
    express.json({
      limit: "1mb",
      verify: (req, _res, buffer) => {
        (req as Request).rawBody = Buffer.from(buffer);
      },
    }),
  );
  app.use(express.urlencoded({ extended: false, limit: "256kb" }));

  app.use(async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (req.path === "/api/health" || req.path === "/api/ready") return next();
      const auth = await resolveSession(database, config, req);
      if (auth) req.auth = auth;
      else delete req.auth;
      next();
    } catch (error) {
      next(error);
    }
  });
  app.use(csrf.doubleCsrfProtection);

  app.use("/api", healthRoutes({ database, redis }));
  app.use("/api/auth", authRoutes({ database, config, logger, mailer, limiters, csrf }));
  app.use("/api/funnels", funnelRoutes({ database, config, logger, limiters, publisher }));
  app.use("/api/domains", domainRoutes({ database, config, limiters, logger, publisher }));
  app.use("/api/integrations", integrationRoutes({ database, config }));
  app.use("/api/settings", settingsRoutes({ database, config, logger, mailer, limiters }));
  app.use("/api/dashboard", dashboardRoutes({ database, config }));
  app.use("/api/ai", aiRoutes({ database, config, limiters, logger }));
  app.use("/api/public", publicApiRoutes({ database, config, limiters, logger }));
  app.get("/p/:slug", (req, res, next) => {
    void publicPageHandler(database, req, res).catch(next);
  });

  app.get("/api/openapi.json", (_req, res) => res.json(openApiDocument));
  if (config.NODE_ENV !== "production") {
    app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return {
    app,
    database,
    redis,
    config,
    publisher,
    async close() {
      await Promise.allSettled([
        database.close(),
        redis?.quit() ?? Promise.resolve(),
      ]);
    },
  };
}
