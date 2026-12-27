import { Redis } from "ioredis";
import { config } from "../config.js";
import { createLogger } from "../logger.js";

const logger = createLogger(config);

if (!config.REDIS_URL) {
  logger.error("REDIS_URL is required to run the worker");
  process.exit(1);
}

const redis = new Redis(config.REDIS_URL, {
  maxRetriesPerRequest: 2,
  enableOfflineQueue: false,
});
redis.on("error", (error) => logger.error({ err: error }, "worker redis error"));

logger.warn(
  "Worker started without job processors. Publish, email and webhook processors are the next phase.",
);

const heartbeat = setInterval(() => {
  void redis
    .ping()
    .then(() => logger.debug("worker heartbeat"))
    .catch((error) => logger.error({ err: error }, "worker heartbeat failed"));
}, 30_000);

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "worker shutting down");
  clearInterval(heartbeat);
  await redis.quit().catch(() => undefined);
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
