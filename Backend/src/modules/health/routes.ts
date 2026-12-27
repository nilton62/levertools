import { Router } from "express";
import type { AppDatabase } from "../../db/index.js";
import type { Redis } from "ioredis";

export function healthRoutes(ctx: { database: AppDatabase; redis: Redis | null }) {
  const router = Router();
  router.get("/health", (_req, res) => {
    res.json({ status: "ok", uptime: Math.round(process.uptime()) });
  });
  router.get("/ready", async (_req, res) => {
    try {
      await ctx.database.health();
      if (ctx.redis) await ctx.redis.ping();
      res.json({ status: "ready", database: "ok", redis: ctx.redis ? "ok" : "not_configured" });
    } catch {
      res.status(503).json({ status: "not_ready", database: "error" });
    }
  });
  return router;
}
