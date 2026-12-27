import pino from "pino";
import type { Config } from "./config.js";

export function createLogger(config: Config) {
  return pino({
    level: config.LOG_LEVEL,
    base: { service: "lever-tools-backend", env: config.NODE_ENV },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "req.headers['x-csrf-token']",
        "res.headers['set-cookie']",
        "*.password",
        "*.currentPassword",
        "*.newPassword",
        "*.token",
        "*.refreshToken",
        "*.apiKey",
        "*.secret",
        "*.csrfToken",
      ],
      censor: "[REDACTED]",
    },
  });
}

export type Logger = ReturnType<typeof createLogger>;
