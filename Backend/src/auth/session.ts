import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import type { Config } from "../config.js";
import type { AppDatabase } from "../db/index.js";
import type { AuthContext } from "../types.js";

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function hashIp(ip: string | undefined, secret: string) {
  if (!ip) return null;
  return createHmac("sha256", secret).update(ip).digest("hex");
}

export function sessionCookieName(config: Config) {
  return config.NODE_ENV === "production" ? "__Host-lt_session" : "lt_session";
}

export function csrfCookieName(config: Config) {
  return config.NODE_ENV === "production" ? "__Host-lt_csrf" : "lt_csrf";
}

export function setSessionCookie(res: Response, config: Config, token: string, maxAgeMs: number) {
  res.cookie(sessionCookieName(config), token, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeMs,
  });
}

export function clearSessionCookie(res: Response, config: Config) {
  res.clearCookie(sessionCookieName(config), {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}

export async function createSession(
  database: AppDatabase,
  config: Config,
  input: {
    userId: string;
    workspaceId: string;
    ip?: string | undefined;
    userAgent?: string | undefined;
  },
) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const idleExpiresAt = new Date(now.getTime() + config.SESSION_IDLE_MINUTES * 60 * 1000);
  const sessionId = randomUUID();
  await database.db
    .insertInto("sessions")
    .values({
      id: sessionId,
      user_id: input.userId,
      workspace_id: input.workspaceId,
      token_hash: hashToken(token),
      created_at: now,
      last_used_at: now,
      expires_at: expiresAt,
      idle_expires_at: idleExpiresAt,
      ip_hash: hashIp(input.ip, config.SESSION_SECRET),
      user_agent: input.userAgent ?? null,
    })
    .execute();
  return { token, sessionId, expiresAt, idleExpiresAt, maxAgeMs: config.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000 };
}

export async function resolveSession(
  database: AppDatabase,
  config: Config,
  req: Request,
): Promise<AuthContext | undefined> {
  const raw = req.cookies?.[sessionCookieName(config)] as string | undefined;
  if (!raw) return undefined;
  const row = await database.db
    .selectFrom("sessions as s")
    .innerJoin("users as u", "u.id", "s.user_id")
    .innerJoin("memberships as m", (join) =>
      join.onRef("m.user_id", "=", "s.user_id").onRef("m.workspace_id", "=", "s.workspace_id"),
    )
    .innerJoin("workspaces as w", "w.id", "s.workspace_id")
    .select([
      "s.id as session_id",
      "s.token_hash",
      "s.user_id",
      "s.workspace_id",
      "s.expires_at",
      "s.idle_expires_at",
      "u.name",
      "u.email",
      "m.role",
    ])
    .where("s.token_hash", "=", hashToken(raw))
    .where("s.revoked_at", "is", null)
    .where("s.expires_at", ">", new Date())
    .where("s.idle_expires_at", ">", new Date())
    .where("w.deleted_at", "is", null)
    .executeTakeFirst();

  if (!row) {
    if (req.res) clearSessionCookie(req.res, config);
    return undefined;
  }

  const now = new Date();
  const idleExpiresAt = new Date(now.getTime() + config.SESSION_IDLE_MINUTES * 60 * 1000);
  await database.db
    .updateTable("sessions")
    .set({ last_used_at: now, idle_expires_at: idleExpiresAt })
    .where("id", "=", row.session_id)
    .execute();

  return {
    sessionId: row.session_id,
    tokenHash: row.token_hash,
    userId: row.user_id,
    workspaceId: row.workspace_id,
    role: row.role,
    name: row.name,
    email: row.email,
  };
}

export async function rotateSession(
  database: AppDatabase,
  config: Config,
  sessionId: string,
): Promise<{ token: string; maxAgeMs: number }> {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const idleExpiresAt = new Date(now.getTime() + config.SESSION_IDLE_MINUTES * 60 * 1000);
  await database.db
    .updateTable("sessions")
    .set({
      token_hash: hashToken(token),
      expires_at: expiresAt,
      idle_expires_at: idleExpiresAt,
      last_used_at: now,
    })
    .where("id", "=", sessionId)
    .where("revoked_at", "is", null)
    .execute();
  return { token, maxAgeMs: config.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000 };
}

export function userDto(auth: AuthContext) {
  return {
    id: auth.userId,
    workspaceId: auth.workspaceId,
    name: auth.name,
    email: auth.email,
    role: auth.role,
  };
}

export async function workspaceDto(database: AppDatabase, workspaceId: string) {
  const row = await database.db
    .selectFrom("workspaces")
    .select(["id", "name", "slug", "plan"])
    .where("id", "=", workspaceId)
    .where("deleted_at", "is", null)
    .executeTakeFirst();
  return row
    ? { id: row.id, name: row.name, slug: row.slug, plan: row.plan }
    : null;
}
