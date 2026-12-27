import { Router } from "express";
import { z } from "zod";
import type { AppDatabase } from "../../db/index.js";
import { ConflictError, ForbiddenError, ValidationError } from "../../errors.js";
import { requireAuth, requireRole } from "../../auth/middleware.js";
import { audit } from "../../audit.js";

function iso(value: unknown) {
  return new Date(value as string | Date).toISOString();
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

export function settingsRoutes(ctx: { database: AppDatabase }) {
  const router = Router();
  const { database } = ctx;

  router.get("/", requireAuth, async (req, res) => {
    res.json(await settingsDto(database, req.auth!));
  });

  router.patch("/profile", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const input = z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().email().max(254) }).strict().parse(req.body);
    const current = await database.db.selectFrom("users").select("email").where("id", "=", auth.userId).executeTakeFirstOrThrow();
    if (input.email.toLowerCase() !== current.email.toLowerCase()) {
      throw new ConflictError(
        "Cambiar el email requiere reautenticación y verificación",
        "reauth_required",
      );
    }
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

  router.patch("/workspace", requireAuth, requireRole("owner", "admin"), async (req, res) => {
    const auth = req.auth!;
    const input = z
      .object({
        name: z.string().trim().min(1).max(120),
        slug: z.string().trim().min(3).max(63).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
        plan: z.enum(["free", "pro", "agency"]).optional(),
        timezone: z.string().min(1).max(80),
        language: z.enum(["es", "en"]),
      })
      .strict()
      .parse(req.body);
    if (input.plan) {
      const current = await database.db.selectFrom("workspaces").select("plan").where("id", "=", auth.workspaceId).executeTakeFirstOrThrow();
      if (input.plan !== current.plan) throw new ForbiddenError("El plan es de solo lectura");
    }
    const conflict = await database.db
      .selectFrom("workspaces")
      .select("id")
      .where("slug", "=", input.slug)
      .where("id", "!=", auth.workspaceId)
      .executeTakeFirst();
    if (conflict) throw new ConflictError("Ese slug ya está en uso", "slug_taken");
    await database.db
      .updateTable("workspaces")
      .set({ name: input.name, slug: input.slug, timezone: input.timezone, language: input.language, updated_at: new Date() })
      .where("id", "=", auth.workspaceId)
      .execute();
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "settings.workspace_updated",
      resourceType: "workspace",
      resourceId: auth.workspaceId,
      requestId: req.id,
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
