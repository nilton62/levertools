import { config } from "./config.js";
import { createApp } from "./app.js";
import { createLogger } from "./logger.js";

const logger = createLogger(config);
const context = await createApp(config);
const server = context.app.listen(config.PORT, () => {
  logger.info(
    { port: config.PORT, driver: context.database.driver, env: config.NODE_ENV },
    "Levertools backend listening",
  );
});

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "shutting down");
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
    setTimeout(resolve, 10_000).unref();
  });
  await context.close();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "unhandled rejection");
  void shutdown("unhandledRejection");
});
process.on("uncaughtException", (error) => {
  logger.fatal({ err: error }, "uncaught exception");
  void shutdown("uncaughtException");
});
