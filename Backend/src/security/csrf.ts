import { doubleCsrf } from "csrf-csrf";
import type { Request } from "express";
import type { Config } from "../config.js";
import { csrfCookieName } from "../auth/session.js";

export function createCsrf(config: Config) {
  return doubleCsrf({
    getSecret: () => config.CSRF_SECRET,
    getSessionIdentifier: (req: Request) => req.auth?.sessionId ?? "anonymous",
    cookieName: csrfCookieName(config),
    cookieOptions: {
      httpOnly: true,
      secure: config.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
    size: 64,
    ignoredMethods: ["GET", "HEAD", "OPTIONS"],
    skipCsrfProtection: (req) => {
      if (!config.CSRF_ENABLED) return true;
      const path = req.path;
      return (
        path === "/api/auth/login" ||
        path === "/api/auth/register" ||
        path === "/api/auth/forgot-password" ||
        path === "/api/auth/reset-password" ||
        path === "/api/auth/verify-email" ||
        path === "/api/auth/verify-email/resend" ||
        path.startsWith("/api/public/") ||
        path.startsWith("/api/webhooks/") ||
        path === "/api/health" ||
        path === "/api/ready"
      );
    },
    errorConfig: {
      statusCode: 403,
      message: "No pudimos verificar la solicitud.",
      code: "csrf_failed",
    },
  });
}
