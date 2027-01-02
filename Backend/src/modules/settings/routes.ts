import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { Config } from "../../config.js";
import type { AppDatabase } from "../../db/index.js";
import { AppError, BadRequestError, ConflictError, NotFoundError, ServiceUnavailableError, ValidationError } from "../../errors.js";
import { requireAuth, requireRole } from "../../auth/middleware.js";
import { audit } from "../../audit.js";
import { MailerError, type Mailer } from "../../mail.js";
import type { Logger } from "../../logger.js";
import type { RateLimiters } from "../../security/rate-limit.js";
import {
  AUTH_CODE_RESEND_COOLDOWN_SECONDS,
  AUTH_CODE_TTL_SECONDS,
  consumeActiveCodes,
  deleteAuthCode,
  getCodeCooldownSeconds,
  issueAuthCode,
  issueAuthCodeValue,
  setAuthCodeProviderMessageId,
  verifyAuthCode,
} from "../../auth/codes.js";
import { emailChangeCodeEmail } from "../../emails/auth-codes.js";

const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());

const profileSchema = z.object({ name: z.string().trim().min(1).max(120) }).strict();
const emailCodeSchema = z.object({ code: z.string().trim().min(1).max(20) }).strict();
const changeEmailSchema = z
  .object({ email: emailSchema, token: z.string().trim().min(32).max(256) })
  .strict();

function iso(value: unknown) {
  return new Date(value as string | Date).toISOString();
}

function maskEmail(email: string) {
  const [local = "", domain = ""] = email.split("@");
  if (!domain) return "***";
  const visible = local.slice(0, 1);
  const hidden = "*".repeat(Math.max(3, Math.min(local.length - 1, 5)));
  return `${visible}${hidden}@${domain}`;
}

function isSixDigitCode(code: string) {
  return /^\d{6}$/.test(code);
}

function safeMailReason(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300);
}

function mapMailError(error: unknown) {
  if (error instanceof MailerError && error.code === "email_not_configured") {
    return new ServiceUnavailableError("El envío de correo no está configurado.", "email_not_configured");
  }
  return new ServiceUnavailableError("No pudimos enviar el correo. Intenta de nuevo.", "email_delivery_failed");
}

async function settingsDto(database: AppDatabase, auth: { userId: string; workspaceId: string; sessionId: string }) {
  const user = await database.db
    .selectFrom("users")
    .select(["name", "email"])
    .where("id", "=", auth.userId)
    .executeTakeFirstOrThrow();
  const workspace = await database.db
    .selectFrom("workspaces")
    .select(["name", "slug", "plan", "timezone", "language"])
    .where("id", "=", auth.workspaceId)
    .executeTakeFirstOrThrow();
  const notifications = await database.db
    .selectFrom("notification_preferences")
    .select(["publications", "errors", "weekly_digest"])
    .where("user_id", "=", auth.userId)
    .where("workspace_id", "=", auth.workspaceId)
    .executeTakeFirst();
  const sessions = await database.db
    .selectFrom("sessions")
    .select(["id", "user_agent", "last_used_at"])
    .where("user_id", "=", auth.userId)
    .where("workspace_id", "=", auth.workspaceId)
    .where("revoked_at", "is", null)
    .where("expires_at", ">", new Date())
    .orderBy("last_used_at", "desc")
    .execute();
  return {
    profile: { name: user.name, email: user.email },
    workspace,
    notifications: {
      publications: notifications?.publications ?? true,
      errors: notifications?.errors ?? true,
      weeklyDigest: notifications?.weekly_digest ?? false,
    },
    sessions: sessions.map((row: any) => ({
      id: row.id,
      device: row.user_agent?.slice(0, 200) ?? "Dispositivo desconocido",
      location: "—",
      lastActive: iso(row.last_used_at),
      current: row.id === auth.sessionId,
    })),
  };
}

export function settingsRoutes(ctx: {
  database: AppDatabase;
  config: Config;
  logger: Logger;
  mailer: Mailer;
  limiters: RateLimiters;
}) {
  const router = Router();
  const { database, config, logger, mailer, limiters } = ctx;

  router.get("/", requireAuth, async (req, res) => {
    res.json(await settingsDto(database, req.auth!));
  });

  router.patch("/profile", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const input = profileSchema.parse(req.body);
    await database.db
      .updateTable("users")
      .set({ name: input.name, updated_at: new Date() })
      .where("id", "=", auth.userId)
      .execute();
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "settings.profile_updated",
      resourceType: "user",
      resourceId: auth.userId,
      requestId: req.id,
    });
    res.json(await settingsDto(database, auth));
  });

  // ── Cambio de correo: 1) código al correo actual, 2) verificar, 3) nuevo correo ──

  router.post("/email/request-code", requireAuth, limiters.emailSendIp, async (req, res) => {
    const auth = req.auth!;
    const user = await database.db
      .selectFrom("users")
      .select(["id", "name", "email"])
      .where("id", "=", auth.userId)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (!user) throw new NotFoundError("Usuario");

    const cooldown = await getCodeCooldownSeconds(database, user.id, "email_change");
    if (cooldown > 0) {
      throw new AppError(429, "code_cooldown", `Espera ${cooldown} s antes de solicitar otro código.`);
    }

    const codeRecord = await database.db
      .transaction()
      .execute((trx) => issueAuthCode(trx, config, { userId: user.id, purpose: "email_change" }));

    try {
      const email = emailChangeCodeEmail({
        name: user.name,
        code: codeRecord.code,
        expiresInMinutes: Math.round(codeRecord.expiresInSeconds / 60),
      });
      const result = await mailer.send({
        to: user.email,
        ...email,
        idempotencyKey: `settings-email-change-${codeRecord.id}`,
      });
      await setAuthCodeProviderMessageId(database, codeRecord.id, result.providerMessageId);
    } catch (error) {
      await deleteAuthCode(database, codeRecord.id);
      logger.warn(
        { event: "settings.email_change_mail_failed", userId: user.id, reason: safeMailReason(error) },
        "email change code mail failed",
      );
      throw mapMailError(error);
    }

    await audit(database, {
      ...auth,
      action: "settings.email_change_code_sent",
      resourceType: "user",
      resourceId: user.id,
      requestId: req.id,
    });

    res.status(202).json({
      status: "code_sent",
      sentTo: maskEmail(user.email),
      expiresInSeconds: codeRecord.expiresInSeconds,
      resendAfterSeconds: AUTH_CODE_RESEND_COOLDOWN_SECONDS,
    });
  });

  router.post("/email/verify-code", requireAuth, limiters.verifyEmail, async (req, res) => {
    const auth = req.auth!;
    const input = emailCodeSchema.parse(req.body);
    const invalid = () =>
      new BadRequestError("El código no es válido o ha caducado", "invalid_email_change_code");

    let changeToken: string | null = null;
    const verified = isSixDigitCode(input.code)
      ? await verifyAuthCode(
          database,
          config,
          { userId: auth.userId, purpose: "email_change", code: input.code },
          async (trx) => {
            const now = new Date();
            await consumeActiveCodes(trx, auth.userId, "email_change", now);
            changeToken = randomBytes(32).toString("hex");
            await issueAuthCodeValue(trx, config, {
              userId: auth.userId,
              purpose: "email_change_verified",
              code: changeToken,
              now,
              maxAttempts: 1,
            });
          },
        )
      : false;

    if (!verified || !changeToken) {
      await audit(database, {
        ...auth,
        action: "settings.email_change_verification_failed",
        resourceType: "user",
        resourceId: auth.userId,
        outcome: "denied",
        requestId: req.id,
      });
      throw invalid();
    }

    await audit(database, {
      ...auth,
      action: "settings.email_change_code_verified",
      resourceType: "user",
      resourceId: auth.userId,
      requestId: req.id,
    });

    res.json({
      changeToken,
      expiresInSeconds: AUTH_CODE_TTL_SECONDS.email_change_verified,
    });
  });

  router.patch("/email", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const input = changeEmailSchema.parse(req.body);
    const newEmail = input.email.toLowerCase();
    const current = await database.db
      .selectFrom("users")
      .select(["email"])
      .where("id", "=", auth.userId)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (!current) throw new NotFoundError("Usuario");
    if (newEmail === current.email.toLowerCase()) {
      throw new ValidationError("El nuevo correo debe ser distinto del actual.");
    }
    const taken = await database.db
      .selectFrom("users")
      .select("id")
      .where("email", "=", newEmail)
      .where("id", "!=", auth.userId)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (taken) throw new ConflictError("Ese correo ya está en uso", "email_taken");

    let changed: boolean;
    try {
      changed = await verifyAuthCode(
        database,
        config,
        { userId: auth.userId, purpose: "email_change_verified", code: input.token },
        async (trx) => {
          const now = new Date();
          await trx
            .updateTable("users")
            .set({ email: newEmail, updated_at: now })
            .where("id", "=", auth.userId)
            .execute();
          await consumeActiveCodes(trx, auth.userId, "email_change", now);
        },
      );
    } catch (error) {
      if ((error as { code?: string }).code === "23505") {
        throw new ConflictError("Ese correo ya está en uso", "email_taken");
      }
      throw error;
    }
    if (!changed) {
      throw new BadRequestError(
        "La verificación de tu correo actual expiró. Solicita un nuevo código.",
        "email_change_token_invalid",
      );
    }

    await audit(database, {
      ...auth,
      action: "settings.email_changed",
      resourceType: "user",
      resourceId: auth.userId,
      requestId: req.id,
      metadata: { previousEmail: current.email, newEmail },
    });
    res.json(await settingsDto(database, auth));
  });

  router.patch("/notifications", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const input = z
      .object({ publications: z.boolean(), errors: z.boolean(), weeklyDigest: z.boolean() })
      .strict()
      .parse(req.body);
    await database.db
      .insertInto("notification_preferences")
      .values({
        user_id: auth.userId,
        workspace_id: auth.workspaceId,
        publications: input.publications,
        errors: input.errors,
        weekly_digest: input.weeklyDigest,
        updated_at: new Date(),
      })
      .onConflict((oc) =>
        oc.columns(["user_id", "workspace_id"]).doUpdateSet({
          publications: input.publications,
          errors: input.errors,
          weekly_digest: input.weeklyDigest,
          updated_at: new Date(),
        }),
      )
      .execute();
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "settings.notifications_updated",
      resourceType: "user",
      resourceId: auth.userId,
      requestId: req.id,
    });
    res.json(await settingsDto(database, auth));
  });

  router.delete("/workspace", requireAuth, requireRole("owner"), async (req, res) => {
    const auth = req.auth!;
    const slug = z.string().min(1).max(120).parse((req.body as { slug?: string })?.slug);
    const workspace = await database.db.selectFrom("workspaces").select(["slug"]).where("id", "=", auth.workspaceId).executeTakeFirstOrThrow();
    if (workspace.slug !== slug) throw new ValidationError("El slug no coincide");
    await database.db.transaction().execute(async (trx) => {
      await trx.updateTable("workspaces").set({ deleted_at: new Date(), updated_at: new Date() }).where("id", "=", auth.workspaceId).execute();
      await trx.updateTable("sessions").set({ revoked_at: new Date() }).where("workspace_id", "=", auth.workspaceId).execute();
    });
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "workspace.deleted",
      resourceType: "workspace",
      resourceId: auth.workspaceId,
      requestId: req.id,
    });
    res.status(204).end();
  });

  return router;
}
