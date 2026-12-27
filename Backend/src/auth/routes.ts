import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { Router } from "express";
import { z } from "zod";
import type { Config } from "../config.js";
import type { AppDatabase } from "../db/index.js";
import { audit } from "../audit.js";
import type { Logger } from "../logger.js";
import { MailerError, type Mailer } from "../mail.js";
import type { RateLimiters } from "../security/rate-limit.js";
import type { createCsrf } from "../security/csrf.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from "../errors.js";
import { passwordResetCodeEmail, verificationCodeEmail } from "../emails/auth-codes.js";
import { requireAuth } from "./middleware.js";
import {
  AUTH_CODE_RESEND_COOLDOWN_SECONDS,
  AUTH_CODE_TTL_SECONDS,
  consumeActiveCodes,
  consumeAllActiveCodes,
  deleteAuthCode,
  getCodeCooldownSeconds,
  hashAuthCode,
  issueAuthCode,
  setAuthCodeProviderMessageId,
  verifyAuthCode,
} from "./codes.js";
import {
  clearSessionCookie,
  createSession,
  hashIp,
  hashToken,
  rotateSession,
  setSessionCookie,
  userDto,
  workspaceDto,
} from "./session.js";
import type { AuthContext } from "../types.js";

const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const passwordSchema = z.string().min(12).max(1024);

const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

const loginSchema = z
  .object({ email: emailSchema, password: z.string().min(1).max(1024) })
  .strict();

const forgotSchema = z.object({ email: emailSchema }).strict();
const verifyEmailSchema = z
  .object({ email: emailSchema, code: z.string().trim().min(1).max(20) })
  .strict();
const resetSchema = z
  .object({ email: emailSchema, code: z.string().trim().min(1).max(20), password: passwordSchema })
  .strict();

function isSixDigitCode(code: string) {
  return /^\d{6}$/.test(code);
}

function mapMailError(error: unknown) {
  if (error instanceof MailerError && error.code === "email_not_configured") {
    return new ServiceUnavailableError(
      "El envío de correo no está configurado.",
      "email_not_configured",
    );
  }
  return new ServiceUnavailableError(
    "No pudimos enviar el correo. Intenta de nuevo.",
    "email_delivery_failed",
  );
}

function safeMailReason(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300);
}
const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1).max(1024), newPassword: passwordSchema })
  .strict();

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}

async function uniqueWorkspaceSlug(database: AppDatabase, name: string) {
  const base = slugify(name) || "workspace";
  let candidate = base;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const exists = await database.db
      .selectFrom("workspaces")
      .select("id")
      .where("slug", "=", candidate)
      .executeTakeFirst();
    if (!exists) return candidate;
    candidate = `${base}-${randomUUID().slice(0, 6)}`;
  }
  return `${base}-${randomUUID().slice(0, 12)}`;
}

async function authContextFor(
  database: AppDatabase,
  input: { sessionId: string; token: string; userId: string; workspaceId: string },
): Promise<AuthContext> {
  const row = await database.db
    .selectFrom("users as u")
    .innerJoin("memberships as m", "m.user_id", "u.id")
    .select(["u.name", "u.email", "m.role"])
    .where("u.id", "=", input.userId)
    .where("m.workspace_id", "=", input.workspaceId)
    .executeTakeFirstOrThrow();
  return {
    sessionId: input.sessionId,
    tokenHash: hashToken(input.token),
    userId: input.userId,
    workspaceId: input.workspaceId,
    role: row.role,
    name: row.name,
    email: row.email,
  };
}

export function authRoutes(ctx: {
  database: AppDatabase;
  config: Config;
  logger: Logger;
  mailer: Mailer;
  limiters: RateLimiters;
  csrf: ReturnType<typeof createCsrf>;
}) {
  const router = Router();
  const { database, config, logger, mailer, limiters, csrf } = ctx;

  router.post("/register", limiters.register, async (req, res) => {
    const input = registerSchema.parse(req.body);
    const existing = await database.db
      .selectFrom("users")
      .select("id")
      .where("email", "=", input.email)
      .executeTakeFirst();
    if (existing) throw new ConflictError("No pudimos crear la cuenta", "email_unavailable");

    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    const userId = randomUUID();
    const workspaceId = randomUUID();
    const workspaceSlug = await uniqueWorkspaceSlug(database, input.name);

    const codeRecord = await database.db.transaction().execute(async (trx) => {
      await trx
        .insertInto("workspaces")
        .values({
          id: workspaceId,
          name: `Workspace de ${input.name}`.slice(0, 120),
          slug: workspaceSlug,
          plan: "free",
        })
        .execute();
      await trx
        .insertInto("users")
        .values({
          id: userId,
          email: input.email,
          name: input.name,
          password_hash: passwordHash,
          email_verified_at: null,
        })
        .execute();
      await trx
        .insertInto("memberships")
        .values({ workspace_id: workspaceId, user_id: userId, role: "owner" })
        .execute();
      await trx
        .insertInto("notification_preferences")
        .values({ user_id: userId, workspace_id: workspaceId })
        .execute();
      return issueAuthCode(trx, config, { userId, purpose: "email_verification" });
    });

    try {
      const email = verificationCodeEmail({
        name: input.name,
        code: codeRecord.code,
        expiresInMinutes: Math.round(codeRecord.expiresInSeconds / 60),
      });
      const result = await mailer.send({
        to: input.email,
        ...email,
        idempotencyKey: `auth-verify-${codeRecord.id}`,
      });
      await setAuthCodeProviderMessageId(database, codeRecord.id, result.providerMessageId);
    } catch (error) {
      await database.db
        .transaction()
        .execute(async (trx) => {
          await trx.deleteFrom("auth_codes").where("user_id", "=", userId).execute();
          await trx
            .deleteFrom("notification_preferences")
            .where("user_id", "=", userId)
            .execute();
          await trx.deleteFrom("memberships").where("user_id", "=", userId).execute();
          await trx.deleteFrom("workspaces").where("id", "=", workspaceId).execute();
          await trx.deleteFrom("users").where("id", "=", userId).execute();
        })
        .catch(() => undefined);
      logger.warn(
        { event: "auth.registration_email_failed", userId, reason: safeMailReason(error) },
        "verification email failed; registration rolled back",
      );
      throw mapMailError(error);
    }

    await audit(database, {
      workspaceId,
      actorId: userId,
      action: "auth.registered",
      resourceType: "user",
      resourceId: userId,
      requestId: req.id,
      ipHash: hashIp(req.ip, config.SESSION_SECRET),
      userAgent: req.get("user-agent"),
    });
    await audit(database, {
      workspaceId,
      actorId: userId,
      action: "auth.verification_code_sent",
      resourceType: "user",
      resourceId: userId,
      requestId: req.id,
      metadata: { purpose: "email_verification", resend: false },
    });
    return res.status(202).json({
      status: "verification_required",
      email: input.email,
      expiresInSeconds: AUTH_CODE_TTL_SECONDS.email_verification,
      resendAfterSeconds: AUTH_CODE_RESEND_COOLDOWN_SECONDS,
    });
  });

  router.post("/verify-email", limiters.verifyEmail, async (req, res) => {
    const input = verifyEmailSchema.parse(req.body);
    const invalid = () =>
      new BadRequestError("El código no es válido o ha caducado", "invalid_verification_code");
    const user = await database.db
      .selectFrom("users")
      .select(["id", "email", "name", "email_verified_at"])
      .where("email", "=", input.email)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (!user) {
      hashAuthCode(config, "email_verification", randomUUID(), input.code);
      throw invalid();
    }
    if (user.email_verified_at) {
      throw new ConflictError("Tu correo ya está verificado.", "email_already_verified");
    }
    if (!isSixDigitCode(input.code)) {
      hashAuthCode(config, "email_verification", user.id, input.code);
      throw invalid();
    }

    const verified = await verifyAuthCode(
      database,
      config,
      { userId: user.id, purpose: "email_verification", code: input.code },
      async (trx) => {
        const now = new Date();
        await trx
          .updateTable("users")
          .set({ email_verified_at: now, updated_at: now })
          .where("id", "=", user.id)
          .execute();
        await consumeActiveCodes(trx, user.id, "email_verification", now);
      },
    );
    if (!verified) {
      await audit(database, {
        actorId: user.id,
        action: "auth.verification_failed",
        resourceType: "user",
        resourceId: user.id,
        outcome: "denied",
        requestId: req.id,
        ipHash: hashIp(req.ip, config.SESSION_SECRET),
        userAgent: req.get("user-agent"),
        metadata: { purpose: "email_verification" },
      });
      throw invalid();
    }

    const membership = await database.db
      .selectFrom("memberships as m")
      .innerJoin("workspaces as w", "w.id", "m.workspace_id")
      .select(["m.workspace_id", "m.role"])
      .where("m.user_id", "=", user.id)
      .where("w.deleted_at", "is", null)
      .orderBy("m.created_at", "asc")
      .executeTakeFirst();
    if (!membership) throw new UnauthorizedError("No hay workspace disponible");

    const session = await createSession(database, config, {
      userId: user.id,
      workspaceId: membership.workspace_id,
      ip: req.ip,
      userAgent: req.get("user-agent"),
    });
    setSessionCookie(res, config, session.token, session.maxAgeMs);
    const auth = await authContextFor(database, {
      sessionId: session.sessionId,
      token: session.token,
      userId: user.id,
      workspaceId: membership.workspace_id,
    });
    req.auth = auth;
    const csrfToken = csrf.generateCsrfToken(req, res);
    await audit(database, {
      ...auth,
      action: "auth.email_verified",
      resourceType: "user",
      resourceId: user.id,
      requestId: req.id,
      ipHash: hashIp(req.ip, config.SESSION_SECRET),
      userAgent: req.get("user-agent"),
    });
    return res.json({
      user: userDto(auth),
      workspace: await workspaceDto(database, membership.workspace_id),
      csrfToken,
    });
  });

  router.post(
    "/verify-email/resend",
    limiters.emailSendIp,
    limiters.resendVerification,
    async (req, res) => {
      const input = forgotSchema.parse(req.body);
      const user = await database.db
        .selectFrom("users")
        .select(["id", "email", "name", "email_verified_at"])
        .where("email", "=", input.email)
        .where("deleted_at", "is", null)
        .executeTakeFirst();
      if (user && !user.email_verified_at) {
        const cooldown = await getCodeCooldownSeconds(database, user.id, "email_verification");
        if (cooldown <= 0) {
          const codeRecord = await database.db
            .transaction()
            .execute((trx) =>
              issueAuthCode(trx, config, { userId: user.id, purpose: "email_verification" }),
            );
          try {
            const email = verificationCodeEmail({
              name: user.name,
              code: codeRecord.code,
              expiresInMinutes: Math.round(codeRecord.expiresInSeconds / 60),
            });
            const result = await mailer.send({
              to: user.email,
              ...email,
              idempotencyKey: `auth-verify-${codeRecord.id}`,
            });
            await setAuthCodeProviderMessageId(database, codeRecord.id, result.providerMessageId);
            await audit(database, {
              actorId: user.id,
              action: "auth.verification_resent",
              resourceType: "user",
              resourceId: user.id,
              requestId: req.id,
              metadata: { purpose: "email_verification" },
            });
          } catch (error) {
            await deleteAuthCode(database, codeRecord.id);
            logger.warn(
              {
                event: "auth.verification_resend_failed",
                userId: user.id,
                reason: safeMailReason(error),
              },
              "verification resend failed",
            );
          }
        }
      }
      return res.status(202).json({
        message:
          "Si el correo está registrado y pendiente de verificación, enviaremos un nuevo código.",
      });
    },
  );

  router.post("/login", limiters.login, async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = await database.db
      .selectFrom("users")
      .select(["id", "email", "name", "password_hash", "email_verified_at"])
      .where("email", "=", input.email)
      .where("deleted_at", "is", null)
      .executeTakeFirst();

    if (!user) {
      await argon2.hash("dummy-password-for-timing", { type: argon2.argon2id });
      throw new UnauthorizedError("Credenciales inválidas", "invalid_credentials");
    }

    const valid = await argon2.verify(user.password_hash, input.password).catch(() => false);
    if (!valid) {
      await audit(database, {
        actorId: user.id,
        action: "auth.login_failed",
        resourceType: "user",
        resourceId: user.id,
        outcome: "denied",
        requestId: req.id,
        ipHash: hashIp(req.ip, config.SESSION_SECRET),
        userAgent: req.get("user-agent"),
      });
      throw new UnauthorizedError("Credenciales inválidas", "invalid_credentials");
    }

    if (!user.email_verified_at) {
      await audit(database, {
        actorId: user.id,
        action: "auth.login_blocked_unverified",
        resourceType: "user",
        resourceId: user.id,
        outcome: "denied",
        requestId: req.id,
        ipHash: hashIp(req.ip, config.SESSION_SECRET),
        userAgent: req.get("user-agent"),
      });
      throw new ForbiddenError("Verifica tu correo para continuar.", "email_not_verified");
    }

    const membership = await database.db
      .selectFrom("memberships as m")
      .innerJoin("workspaces as w", "w.id", "m.workspace_id")
      .select(["m.workspace_id", "m.role", "w.name as workspace_name", "w.slug", "w.plan"])
      .where("m.user_id", "=", user.id)
      .where("w.deleted_at", "is", null)
      .orderBy("m.created_at", "asc")
      .executeTakeFirst();
    if (!membership) throw new UnauthorizedError("No hay workspace disponible");

    const session = await createSession(database, config, {
      userId: user.id,
      workspaceId: membership.workspace_id,
      ip: req.ip,
      userAgent: req.get("user-agent"),
    });
    setSessionCookie(res, config, session.token, session.maxAgeMs);
    const auth: AuthContext = {
      sessionId: session.sessionId,
      tokenHash: hashToken(session.token),
      userId: user.id,
      workspaceId: membership.workspace_id,
      role: membership.role,
      name: user.name,
      email: user.email,
    };
    req.auth = auth;
    const csrfToken = csrf.generateCsrfToken(req, res);
    await audit(database, {
      ...auth,
      action: "auth.login_succeeded",
      resourceType: "session",
      resourceId: session.sessionId,
      requestId: req.id,
      ipHash: hashIp(req.ip, config.SESSION_SECRET),
      userAgent: req.get("user-agent"),
    });
    return res.json({
      user: userDto(auth),
      workspace: {
        id: membership.workspace_id,
        name: membership.workspace_name,
        slug: membership.slug,
        plan: membership.plan,
      },
      csrfToken,
    });
  });

  router.get("/me", requireAuth, async (req, res) => {
    const auth = req.auth!;
    return res.json({
      user: userDto(auth),
      workspace: await workspaceDto(database, auth.workspaceId),
    });
  });

  router.post("/logout", requireAuth, async (req, res) => {
    const auth = req.auth!;
    await database.db
      .updateTable("sessions")
      .set({ revoked_at: new Date() })
      .where("id", "=", auth.sessionId)
      .execute();
    clearSessionCookie(res, config);
    await audit(database, {
      ...auth,
      action: "auth.logout",
      resourceType: "session",
      resourceId: auth.sessionId,
      requestId: req.id,
    });
    return res.status(204).end();
  });

  router.post("/refresh", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const rotated = await rotateSession(database, config, auth.sessionId);
    setSessionCookie(res, config, rotated.token, rotated.maxAgeMs);
    const csrfToken = csrf.generateCsrfToken(req, res);
    return res.json({
      user: userDto(auth),
      workspace: await workspaceDto(database, auth.workspaceId),
      csrfToken,
    });
  });

  router.get("/csrf", requireAuth, async (req, res) => {
    return res.json({ csrfToken: csrf.generateCsrfToken(req, res) });
  });

  router.post(
    "/forgot-password",
    limiters.emailSendIp,
    limiters.forgot,
    async (req, res) => {
      const input = forgotSchema.parse(req.body);
      const user = await database.db
        .selectFrom("users")
        .select(["id", "email", "name"])
        .where("email", "=", input.email)
        .where("deleted_at", "is", null)
        .executeTakeFirst();
      if (user) {
        const cooldown = await getCodeCooldownSeconds(database, user.id, "password_reset");
        if (cooldown <= 0) {
          const codeRecord = await database.db
            .transaction()
            .execute((trx) =>
              issueAuthCode(trx, config, { userId: user.id, purpose: "password_reset" }),
            );
          try {
            const email = passwordResetCodeEmail({
              name: user.name,
              code: codeRecord.code,
              expiresInMinutes: Math.round(codeRecord.expiresInSeconds / 60),
            });
            const result = await mailer.send({
              to: user.email,
              ...email,
              idempotencyKey: `auth-reset-${codeRecord.id}`,
            });
            await setAuthCodeProviderMessageId(database, codeRecord.id, result.providerMessageId);
            await audit(database, {
              actorId: user.id,
              action: "auth.password_reset_code_sent",
              resourceType: "user",
              resourceId: user.id,
              requestId: req.id,
              metadata: { purpose: "password_reset" },
            });
            logger.info(
              { event: "auth.password_reset_requested", userId: user.id },
              "reset code requested",
            );
          } catch (error) {
            await deleteAuthCode(database, codeRecord.id);
            logger.warn(
              {
                event: "auth.password_reset_code_failed",
                userId: user.id,
                reason: safeMailReason(error),
              },
              "reset code email failed",
            );
          }
        }
      }
      return res.status(202).json({
        message: "Si el correo existe, te enviaremos un código para restablecer tu contraseña.",
      });
    },
  );

  router.post("/reset-password", limiters.resetPassword, async (req, res) => {
    const input = resetSchema.parse(req.body);
    const invalid = () =>
      new BadRequestError("El código no es válido o ha caducado", "invalid_reset_code");
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    const user = await database.db
      .selectFrom("users")
      .select(["id"])
      .where("email", "=", input.email)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (!user || !isSixDigitCode(input.code)) {
      hashAuthCode(config, "password_reset", user?.id ?? randomUUID(), input.code);
      throw invalid();
    }
    const verified = await verifyAuthCode(
      database,
      config,
      { userId: user.id, purpose: "password_reset", code: input.code },
      async (trx) => {
        const now = new Date();
        await trx
          .updateTable("users")
          .set({ password_hash: passwordHash, updated_at: now })
          .where("id", "=", user.id)
          .execute();
        await trx
          .updateTable("sessions")
          .set({ revoked_at: now })
          .where("user_id", "=", user.id)
          .where("revoked_at", "is", null)
          .execute();
        await consumeAllActiveCodes(trx, user.id, now);
      },
    );
    if (!verified) {
      await audit(database, {
        actorId: user.id,
        action: "auth.password_reset_failed",
        resourceType: "user",
        resourceId: user.id,
        outcome: "denied",
        requestId: req.id,
        ipHash: hashIp(req.ip, config.SESSION_SECRET),
        userAgent: req.get("user-agent"),
        metadata: { purpose: "password_reset" },
      });
      throw invalid();
    }
    clearSessionCookie(res, config);
    await audit(database, {
      actorId: user.id,
      action: "auth.password_reset_succeeded",
      resourceType: "user",
      resourceId: user.id,
      requestId: req.id,
      ipHash: hashIp(req.ip, config.SESSION_SECRET),
      userAgent: req.get("user-agent"),
    });
    return res.status(204).end();
  });

  router.post("/change-password", requireAuth, async (req, res) => {
    const input = changePasswordSchema.parse(req.body);
    const auth = req.auth!;
    const user = await database.db
      .selectFrom("users")
      .select("password_hash")
      .where("id", "=", auth.userId)
      .executeTakeFirst();
    if (!user) throw new NotFoundError("Usuario");
    const valid = await argon2.verify(user.password_hash, input.currentPassword).catch(() => false);
    if (!valid) throw new ValidationError("La contraseña actual no es correcta");
    const passwordHash = await argon2.hash(input.newPassword, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    await database.db.transaction().execute(async (trx) => {
      await trx
        .updateTable("users")
        .set({ password_hash: passwordHash, updated_at: new Date() })
        .where("id", "=", auth.userId)
        .execute();
      await trx
        .updateTable("sessions")
        .set({ revoked_at: new Date() })
        .where("user_id", "=", auth.userId)
        .where("id", "!=", auth.sessionId)
        .where("revoked_at", "is", null)
        .execute();
    });
    await audit(database, {
      ...auth,
      action: "auth.password_changed",
      resourceType: "user",
      resourceId: auth.userId,
      requestId: req.id,
    });
    return res.status(204).end();
  });

  router.get("/sessions", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const rows = await database.db
      .selectFrom("sessions")
      .select(["id", "user_agent", "last_used_at"])
      .where("user_id", "=", auth.userId)
      .where("workspace_id", "=", auth.workspaceId)
      .where("revoked_at", "is", null)
      .where("expires_at", ">", new Date())
      .orderBy("last_used_at", "desc")
      .execute();
    return res.json(
      rows.map((row: { id: string; user_agent: string | null; last_used_at: Date }) => ({
        id: row.id,
        device: row.user_agent?.slice(0, 200) ?? "Dispositivo desconocido",
        location: "—",
        lastActive: new Date(row.last_used_at).toISOString(),
        current: row.id === auth.sessionId,
      })),
    );
  });

  router.delete("/sessions/:id", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const id = z.string().uuid().parse(req.params.id);
    if (id === auth.sessionId) throw new BadRequestError("No puedes revocar la sesión actual");
    const result = await database.db
      .updateTable("sessions")
      .set({ revoked_at: new Date() })
      .where("id", "=", id)
      .where("user_id", "=", auth.userId)
      .where("revoked_at", "is", null)
      .returning("id")
      .executeTakeFirst();
    if (!result) throw new NotFoundError("Sesión");
    await audit(database, {
      ...auth,
      action: "auth.session_revoked",
      resourceType: "session",
      resourceId: id,
      requestId: req.id,
    });
    return res.status(204).end();
  });

  router.delete("/sessions", requireAuth, async (req, res) => {
    const auth = req.auth!;
    await database.db
      .updateTable("sessions")
      .set({ revoked_at: new Date() })
      .where("user_id", "=", auth.userId)
      .where("id", "!=", auth.sessionId)
      .where("revoked_at", "is", null)
      .execute();
    await audit(database, {
      ...auth,
      action: "auth.other_sessions_revoked",
      resourceType: "session",
      resourceId: auth.sessionId,
      requestId: req.id,
    });
    return res.status(204).end();
  });

  return router;
}
