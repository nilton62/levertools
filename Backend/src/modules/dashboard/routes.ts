import { Router } from "express";
import type { AppDatabase } from "../../db/index.js";
import { requireAuth } from "../../auth/middleware.js";
import type { Config } from "../../config.js";

function iso(value: unknown) {
  return new Date(value as string | Date).toISOString();
}

export function dashboardRoutes(ctx: { database: AppDatabase; config: Config }) {
  const router = Router();
  const { database } = ctx;

  router.get("/", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const stats = await database.db
      .selectFrom("funnels")
      .select((eb: any) => [
        eb.fn.count("id").as("funnels"),
        eb.fn.sum("visitors").as("visitors"),
        eb.fn.sum("conversions").as("conversions"),
      ])
      .where("workspace_id", "=", auth.workspaceId)
      .where("deleted_at", "is", null)
      .executeTakeFirst();

    const top = await database.db
      .selectFrom("funnels")
      .select(["id", "name", "conversions"])
      .where("workspace_id", "=", auth.workspaceId)
      .where("deleted_at", "is", null)
      .orderBy("conversions", "desc")
      .limit(5)
      .execute();

    const activityRows = await database.db
      .selectFrom("audit_events")
      .select(["id", "action", "metadata", "created_at"])
      .where("workspace_id", "=", auth.workspaceId)
      .where("action", "in", [
        "funnel.created",
        "funnel.updated",
        "funnel.published",
        "funnel.duplicated",
        "lead.created",
      ])
      .orderBy("created_at", "desc")
      .limit(20)
      .execute();

    const activity = activityRows.map((row: any) => {
      const message =
        typeof row.metadata?.message === "string"
          ? row.metadata.message
          : row.action === "funnel.published"
            ? "Publicaste un funnel"
            : row.action.startsWith("lead.")
              ? "Nuevo lead"
              : "Actividad del workspace";
      const type = row.action.startsWith("funnel.published")
        ? "publish"
        : row.action.startsWith("lead.")
          ? "lead"
          : "edit";
      return { id: row.id, message, at: iso(row.created_at), type };
    });

    res.json({
      kpis: {
        visitors: Number(stats?.visitors ?? 0),
        conversions: Number(stats?.conversions ?? 0),
        funnels: Number(stats?.funnels ?? 0),
        revenueCents: 0,
      },
      topFunnels: top.map((row: any) => ({
        id: row.id,
        name: row.name,
        conversions: Number(row.conversions),
      })),
      activity,
    });
  });

  return router;
}
