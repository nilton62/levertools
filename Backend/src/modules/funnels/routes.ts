import { createHash, randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { AppDatabase } from "../../db/index.js";
import type { Config } from "../../config.js";
import type { Logger } from "../../logger.js";
import type { RateLimiters } from "../../security/rate-limit.js";
import { audit } from "../../audit.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../errors.js";
import { requireAuth, requireRole } from "../../auth/middleware.js";
import {
  createFunnelSchema,
  defaultStepSlug,
  funnelPatchSchema,
  normalizeNewSteps,
  normalizeStepSlugs,
} from "./validation.js";
import { defaultSteps } from "./defaults.js";
import { extractFreeformPalette } from "../ai/freeform.js";
import type { PublishingProvider } from "../publishing/provider.js";
import {
  cleanupFunnelPublication,
  isReservedHostname,
  isReservedPlatformSlug,
  parsePublicationManifest,
  platformHostname,
  publishFunnelSite,
  requireUsableCustomDomain,
  siteIdForFunnel,
  type PublishContext,
} from "../publishing/service.js";

const idSchema = z.string().uuid();

function iso(value: unknown) {
  return new Date(value as string | Date).toISOString();
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 72);
}

export async function uniqueSlug(database: AppDatabase, base: string, config: Config) {
  const root = slugify(base) || "funnel";
  const platformHostname = (slug: string) =>
    `${slug}.${config.CLOUDFRONT_PLATFORM_DOMAIN.toLowerCase()}`;
  const isTaken = async (candidate: string) => {
    const row = await database.db
      .selectFrom("funnels")
      .select("id")
      .where("slug", "=", candidate)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (row) return true;
    const domain = await database.db
      .selectFrom("domains")
      .select("id")
      .where("hostname", "=", platformHostname(candidate))
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    return Boolean(domain);
  };
  let candidate = root;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (!isReservedPlatformSlug(candidate) && !(await isTaken(candidate))) return candidate;
    candidate = `${root}-${attempt + 2}`;
  }
  let fallback = `${root}-${randomUUID().slice(0, 8)}`;
  while (isReservedPlatformSlug(fallback) || (await isTaken(fallback))) {
    fallback = `${root}-${randomUUID().slice(0, 8)}`;
  }
  return fallback;
}

async function loadSteps(database: AppDatabase, workspaceId: string, funnelId: string) {
  return database.db
    .selectFrom("funnel_steps as s")
    .leftJoin("landing_artifacts as a", "a.id", "s.artifact_id")
    .selectAll("s")
    .select([
      "a.html as artifact_html",
      "a.css as artifact_css",
      "a.js as artifact_js",
      "a.manifest as artifact_manifest",
    ])
    .where("s.workspace_id", "=", workspaceId)
    .where("s.funnel_id", "=", funnelId)
    .orderBy("s.position", "asc")
    .execute();
}

function stepDto(row: any) {
  const renderMode = row.render_mode ?? "blocks";
  const patches = Array.isArray(row.artifact_patches) ? row.artifact_patches : [];
  let freeform: Record<string, unknown> | undefined;
  if (renderMode === "freeform" && row.artifact_id && row.artifact_html !== null && row.artifact_html !== undefined) {
    const rawManifest = (row.artifact_manifest ?? {
      meta: { title: "", description: "" },
      blocks: [],
    }) as {
      meta?: { title: string; description: string };
      palette?: unknown[];
      blocks?: unknown[];
      [key: string]: unknown;
    };
    const manifest = {
      ...rawManifest,
      meta: rawManifest.meta ?? { title: "", description: "" },
      blocks: rawManifest.blocks ?? [],
      palette:
        Array.isArray(rawManifest.palette) && rawManifest.palette.length > 0
          ? rawManifest.palette
          : extractFreeformPalette(row.artifact_html ?? "", row.artifact_css ?? ""),
    };
    freeform = {
      id: row.artifact_id,
      html: row.artifact_html,
      css: row.artifact_css ?? "",
      js: row.artifact_js ?? "",
      manifest,
      patches,
    };
  }
  return {
    id: row.id,
    funnelId: row.funnel_id,
    type: row.type,
    name: row.name,
    slug: row.slug ?? `step-${Number(row.position ?? 0) + 1}`,
    isRoot: Boolean(row.is_root),
    order: row.position,
    themeId: row.theme_id,
    ...(row.max_width !== null ? { maxWidth: row.max_width } : {}),
    ...(row.font_family ? { fontFamily: row.font_family } : {}),
    ...(row.tokens ? { tokens: row.tokens } : {}),
    renderMode,
    ...(row.artifact_id ? { artifactId: row.artifact_id, artifactPatches: patches } : {}),
    ...(freeform ? { freeform } : {}),
    blocks: row.blocks ?? [],
  };
}

export async function funnelDto(database: AppDatabase, row: any, config?: Config) {
  const steps = await loadSteps(database, row.workspace_id, row.id);
  let customDomain: { hostname: string; status: string } | null = null;
  if (row.domain_id) {
    const domain = await database.db
      .selectFrom("domains")
      .select(["hostname", "status", "domain_type"])
      .where("id", "=", row.domain_id)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (
      domain &&
      domain.status === "active" &&
      (domain.domain_type === "platform" ||
        !config ||
        !isReservedHostname(domain.hostname, config))
    ) {
      customDomain = domain;
    }
  }
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    slug: row.slug,
    status: row.status,
    siteId: row.site_id ?? siteIdForFunnel(row.id),
    stepIds: steps.map((step: any) => step.id),
    steps: steps.map(stepDto),
    ...(row.domain_id ? { domainId: row.domain_id } : {}),
    ...(row.theme_id ? { themeId: row.theme_id } : {}),
    ...(row.meta_pixel_id ? { metaPixelId: row.meta_pixel_id } : {}),
    ...(row.status === "published" && config
      ? (() => {
          const rootStep = steps.find((step: any) => step.is_root);
          const firstSlug = steps[0]?.slug ?? row.slug;
          if (customDomain) {
            return {
              publicUrl: rootStep
                ? `https://${customDomain.hostname}/`
                : `https://${customDomain.hostname}/${firstSlug}/`,
            };
          }
          return {
            publicUrl: rootStep
              ? `https://${platformHostname(row.slug, config)}`
              : `https://${platformHostname(row.slug, config)}/${firstSlug}/`,
          };
        })()
      : {}),
    conversions: row.conversions,
    visitors: row.visitors,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

async function getFunnelRow(database: AppDatabase, workspaceId: string, id: string) {
  const row = await database.db
    .selectFrom("funnels")
    .selectAll()
    .where("id", "=", id)
    .where("workspace_id", "=", workspaceId)
    .where("deleted_at", "is", null)
    .executeTakeFirst();
  if (!row) throw new NotFoundError("Funnel");
  return row;
}


export function funnelRoutes(ctx: {
  database: AppDatabase;
  config: Config;
  logger: Logger;
  limiters: RateLimiters;
  publisher: PublishingProvider;
}) {
  const router = Router();
  const { database, config, logger, limiters, publisher } = ctx;
  const publishCtx: PublishContext = { database, config, logger, publisher };

  router.get("/", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const rows = await database.db
      .selectFrom("funnels")
      .selectAll()
      .where("workspace_id", "=", auth.workspaceId)
      .where("deleted_at", "is", null)
      .orderBy("updated_at", "desc")
      .execute();
    res.json(await Promise.all(rows.map((row: any) => funnelDto(database, row, config))));
  });

  router.post("/", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const input = createFunnelSchema.parse(req.body);
    const funnelId = randomUUID();
    const slug = await uniqueSlug(database, input.name, config);
    const preparedSteps = normalizeNewSteps(defaultSteps(input.method, funnelId) as any, funnelId);
    if (preparedSteps[0]) preparedSteps[0].isRoot = true;
    const steps = normalizeStepSlugs(preparedSteps, slug);
    await database.db.transaction().execute(async (trx) => {
      await trx
        .insertInto("funnels")
        .values({
          id: funnelId,
          workspace_id: auth.workspaceId,
          name: input.name,
          slug,
          status: "draft",
          domain_id: null,
          theme_id: null,
          site_id: siteIdForFunnel(funnelId),
        })
        .execute();
      for (const step of steps) {
        await trx
          .insertInto("funnel_steps")
          .values({
            id: step.id,
            workspace_id: auth.workspaceId,
            funnel_id: funnelId,
            type: step.type,
            name: step.name,
            slug: step.slug,
            is_root: Boolean(step.isRoot),
            position: step.order,
            theme_id: step.themeId,
            max_width: step.maxWidth ?? null,
            font_family: step.fontFamily ?? null,
            tokens: step.tokens ?? null,
            render_mode: step.renderMode ?? "blocks",
            artifact_id: step.artifactId ?? null,
            artifact_patches: JSON.stringify(step.artifactPatches ?? []),
            blocks: JSON.stringify(step.blocks),
          })
          .execute();
      }
    });
    const row = await getFunnelRow(database, auth.workspaceId, funnelId);
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "funnel.created",
      resourceType: "funnel",
      resourceId: funnelId,
      requestId: req.id,
      metadata: { method: input.method },
    });
    res.status(201).json(await funnelDto(database, row, config));
  });

  router.get("/:id", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const id = idSchema.parse(req.params.id);
    const row = await getFunnelRow(database, auth.workspaceId, id);
    res.json(await funnelDto(database, row, config));
  });

  router.patch("/:id", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const id = idSchema.parse(req.params.id);
    const current = await getFunnelRow(database, auth.workspaceId, id);
    const input = funnelPatchSchema.parse(req.body);
    if (input.status === "published") {
      throw new ValidationError("Publica con POST /funnels/:id/publish");
    }
    if (input.domainId !== undefined && input.domainId !== null) {
      await requireUsableCustomDomain(database, auth.workspaceId, input.domainId);
    }
    if (input.slug && input.slug !== current.slug && isReservedPlatformSlug(input.slug)) {
      throw new ValidationError("Ese subdominio está reservado por la plataforma.");
    }
    const nextSlug =
      input.slug && input.slug !== current.slug
        ? await uniqueSlug(database, input.slug, config)
        : current.slug;
    const normalizedSteps =
      input.steps !== undefined
        ? normalizeStepSlugs(normalizeNewSteps(input.steps as any, id), nextSlug)
        : null;

    if (normalizedSteps) {
      for (const step of normalizedSteps) {
        if (step.renderMode === "freeform") {
          if (!step.artifactId) throw new ValidationError("El paso libre necesita un artifactId");
          const artifact = await database.db
            .selectFrom("landing_artifacts")
            .select("id")
            .where("id", "=", step.artifactId)
            .where("workspace_id", "=", auth.workspaceId)
            .executeTakeFirst();
          if (!artifact) throw new ValidationError("El artefacto libre no pertenece al workspace");
        }
      }
    }

    await database.db.transaction().execute(async (trx) => {
      await trx
        .updateTable("funnels")
        .set({
          ...(input.name !== undefined ? { name: input.name } : {}),
          slug: nextSlug,
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.domainId !== undefined ? { domain_id: input.domainId } : {}),
          ...(input.themeId !== undefined ? { theme_id: input.themeId } : {}),
          updated_at: new Date(),
        })
        .where("id", "=", id)
        .where("workspace_id", "=", auth.workspaceId)
        .execute();

      if (normalizedSteps) {
        const existing = await trx
          .selectFrom("funnel_steps")
          .select("id")
          .where("workspace_id", "=", auth.workspaceId)
          .where("funnel_id", "=", id)
          .execute();
        const existingIds = new Set(existing.map((row: any) => row.id));
        const incomingIds = new Set(normalizedSteps.map((step) => step.id));
        for (const step of normalizedSteps) {
          const renderMode = step.renderMode ?? "blocks";
          const artifactId = renderMode === "freeform" ? step.artifactId ?? null : null;
          const artifactPatches = JSON.stringify(
            renderMode === "freeform" ? step.artifactPatches ?? [] : [],
          );
          if (existingIds.has(step.id)) {
            await trx
              .updateTable("funnel_steps")
              .set({
                type: step.type,
                name: step.name,
                slug: step.slug,
                is_root: Boolean(step.isRoot),
                position: step.order,
                theme_id: step.themeId,
                max_width: step.maxWidth ?? null,
                font_family: step.fontFamily ?? null,
                tokens: step.tokens ?? null,
                render_mode: renderMode,
                artifact_id: artifactId,
                artifact_patches: artifactPatches,
                blocks: JSON.stringify(step.blocks),
                updated_at: new Date(),
              })
              .where("id", "=", step.id)
              .where("workspace_id", "=", auth.workspaceId)
              .where("funnel_id", "=", id)
              .execute();
          } else {
            await trx
              .insertInto("funnel_steps")
              .values({
                id: step.id,
                workspace_id: auth.workspaceId,
                funnel_id: id,
                type: step.type,
                name: step.name,
                slug: step.slug,
                is_root: Boolean(step.isRoot),
                position: step.order,
                theme_id: step.themeId,
                max_width: step.maxWidth ?? null,
                font_family: step.fontFamily ?? null,
                tokens: step.tokens ?? null,
                render_mode: renderMode,
                artifact_id: artifactId,
                artifact_patches: artifactPatches,
                blocks: JSON.stringify(step.blocks),
              })
              .execute();
          }
        }
        const toDelete = [...existingIds].filter((stepId) => !incomingIds.has(stepId));
        if (toDelete.length) {
          await trx
            .deleteFrom("funnel_steps")
            .where("workspace_id", "=", auth.workspaceId)
            .where("funnel_id", "=", id)
            .where("id", "in", toDelete)
            .execute();
        }
      }
    });

    const row = await getFunnelRow(database, auth.workspaceId, id);
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "funnel.updated",
      resourceType: "funnel",
      resourceId: id,
      requestId: req.id,
    });
    res.json(await funnelDto(database, row, config));
  });

  router.delete("/:id", requireAuth, requireRole("owner", "admin"), async (req, res) => {
    const auth = req.auth!;
    const id = idSchema.parse(req.params.id);
    const funnel = await getFunnelRow(database, auth.workspaceId, id);
    const latest = await database.db
      .selectFrom("funnel_publications")
      .select("published_manifest")
      .where("funnel_id", "=", id)
      .where("workspace_id", "=", auth.workspaceId)
      .where("unpublished_at", "is", null)
      .orderBy("published_at", "desc")
      .limit(1)
      .executeTakeFirst();
    await cleanupFunnelPublication(
      publishCtx,
      funnel,
      parsePublicationManifest(latest?.published_manifest),
    );
    await database.db.transaction().execute(async (trx) => {
      await trx
        .updateTable("funnels")
        .set({ deleted_at: new Date(), updated_at: new Date(), status: "archived" })
        .where("id", "=", id)
        .where("workspace_id", "=", auth.workspaceId)
        .execute();
      await trx
        .updateTable("funnel_publications")
        .set({ unpublished_at: new Date() })
        .where("funnel_id", "=", id)
        .where("workspace_id", "=", auth.workspaceId)
        .where("unpublished_at", "is", null)
        .execute();
    });
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "funnel.deleted",
      resourceType: "funnel",
      resourceId: id,
      requestId: req.id,
    });
    res.status(204).end();
  });

  router.post("/:id/duplicate", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const id = idSchema.parse(req.params.id);
    const source = await getFunnelRow(database, auth.workspaceId, id);
    const sourceSteps = await loadSteps(database, auth.workspaceId, id);
    const cloneId = randomUUID();
    const slug = await uniqueSlug(database, `${source.slug}-copia`, config);
    await database.db.transaction().execute(async (trx) => {
      await trx
        .insertInto("funnels")
        .values({
          id: cloneId,
          workspace_id: auth.workspaceId,
          name: `${source.name} (copia)`.slice(0, 80),
          slug,
          status: "draft",
          domain_id: null,
          theme_id: source.theme_id,
          site_id: siteIdForFunnel(cloneId),
        })
        .execute();
      for (const [stepIndex, step] of sourceSteps.entries()) {
        await trx
          .insertInto("funnel_steps")
          .values({
            id: randomUUID(),
            workspace_id: auth.workspaceId,
            funnel_id: cloneId,
            type: step.type,
            name: step.name,
            slug: defaultStepSlug(slug, stepIndex),
            is_root: stepIndex === 0,
            position: step.position,
            theme_id: step.theme_id,
            max_width: step.max_width,
            font_family: step.font_family,
            tokens: step.tokens,
            render_mode: step.render_mode ?? "blocks",
            artifact_id: step.artifact_id ?? null,
            artifact_patches: JSON.stringify(step.artifact_patches ?? []),
            blocks: JSON.stringify(step.blocks),
          })
          .execute();
      }
    });
    const row = await getFunnelRow(database, auth.workspaceId, cloneId);
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "funnel.duplicated",
      resourceType: "funnel",
      resourceId: cloneId,
      requestId: req.id,
      metadata: { sourceId: id },
    });
    res.status(201).json(await funnelDto(database, row, config));
  });

  router.post(
    "/:id/publish",
    requireAuth,
    requireRole("owner", "admin"),
    limiters.publish,
    async (req, res) => {
      const auth = req.auth!;
      const id = idSchema.parse(req.params.id);
      const row = await getFunnelRow(database, auth.workspaceId, id);
      const steps = await loadSteps(database, auth.workspaceId, id);
      if (
        !steps.length ||
        !steps.some(
          (step: any) =>
            (Array.isArray(step.blocks) && step.blocks.length > 0) ||
            (step.render_mode === "freeform" && Boolean(step.artifact_id)),
        )
      ) {
        throw new ValidationError("El funnel necesita al menos un paso con contenido");
      }
      if (row.status === "archived") throw new ConflictError("Archiva o restaura el funnel antes de publicar");
      let customDomain: any = null;
      if (row.domain_id) {
        const domain = await requireUsableCustomDomain(database, auth.workspaceId, row.domain_id);
        if (domain.domain_type === "platform" || !isReservedHostname(domain.hostname, config)) {
          customDomain = domain;
        }
      }

      const maxRevision = await database.db
        .selectFrom("funnel_publications")
        .select((eb: any) => eb.fn.max("revision").as("revision"))
        .where("funnel_id", "=", id)
        .executeTakeFirst();
      const revision = Number((maxRevision as { revision?: number } | undefined)?.revision ?? 0) + 1;
      const snapshot = {
        version: 1,
        steps: steps.map(stepDto),
        funnel: {
          id: row.id,
          name: row.name,
          slug: row.slug,
          themeId: row.theme_id,
          metaPixelId: row.meta_pixel_id ?? null,
        },
      };
      if (customDomain) {
        const hasRootStep = snapshot.steps.some((step: any) => step.isRoot);
        if (hasRootStep) {
          const rootConflict = await database.db
            .selectFrom("funnel_steps as s")
            .innerJoin("funnels as f", "f.id", "s.funnel_id")
            .select(["f.name as funnel_name", "s.name as step_name"])
            .where("f.domain_id", "=", customDomain.id)
            .where("f.id", "!=", id)
            .where("f.status", "=", "published")
            .where("f.deleted_at", "is", null)
            .where("s.is_root", "=", true)
            .executeTakeFirst();
          if (rootConflict) {
            const conflict = rootConflict as { funnel_name: string; step_name: string };
            throw new ConflictError(
              `La página principal de ${customDomain.hostname} ya está ocupada por el paso "${conflict.step_name}" del funnel "${conflict.funnel_name}". Desmarca "Página principal" en este paso o usa otro dominio.`,
              "root_step_conflict",
            );
          }
        }
        const nonRootSlugs = snapshot.steps
          .filter((step: any) => !step.isRoot)
          .map((step: any) => step.slug);
        if (nonRootSlugs.length) {
          const conflicts = await database.db
            .selectFrom("funnel_steps as s")
            .innerJoin("funnels as f", "f.id", "s.funnel_id")
            .select(["f.name as funnel_name", "s.slug as step_slug"])
            .where("f.domain_id", "=", customDomain.id)
            .where("f.id", "!=", id)
            .where("f.status", "=", "published")
            .where("f.deleted_at", "is", null)
            .where("s.is_root", "=", false)
            .where("s.slug", "in", nonRootSlugs)
            .execute();
          if (conflicts.length) {
            const conflict = conflicts[0] as { funnel_name: string; step_slug: string };
            throw new ConflictError(
              `La ruta /${conflict.step_slug}/ ya está en uso por el funnel "${conflict.funnel_name}" en este dominio`,
              "step_slug_conflict",
            );
          }
        }
      }
      const previousPublication = await database.db
        .selectFrom("funnel_publications")
        .select("published_manifest")
        .where("funnel_id", "=", id)
        .where("workspace_id", "=", auth.workspaceId)
        .where("unpublished_at", "is", null)
        .orderBy("published_at", "desc")
        .limit(1)
        .executeTakeFirst();
      const published = await publishFunnelSite(publishCtx, {
        funnel: row,
        snapshot,
        oldManifest: parsePublicationManifest(previousPublication?.published_manifest),
        customDomain,
      });
      const publicationId = randomUUID();
      await database.db.transaction().execute(async (trx) => {
        await trx
          .insertInto("funnel_publications")
          .values({
            id: publicationId,
            workspace_id: auth.workspaceId,
            funnel_id: id,
            revision,
            schema_snapshot: snapshot,
            content_hash: createHash("sha256").update(JSON.stringify(snapshot)).digest("hex"),
            artifact_key: `sites/${row.site_id}`,
            published_manifest: published.manifest,
            published_by: auth.userId,
          })
          .execute();
        await trx
          .updateTable("funnels")
          .set({
            status: "published",
            cf_tenant_id: published.platformTenantId,
            cf_tenant_name: row.cf_tenant_name ?? `lt-fun-${row.id}`,
            updated_at: new Date(),
          })
          .where("id", "=", id)
          .where("workspace_id", "=", auth.workspaceId)
          .execute();
      });
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "funnel.published",
        resourceType: "funnel",
        resourceId: id,
        requestId: req.id,
        metadata: {
          revision,
          publicationId,
          publicUrl: published.publicUrl,
          tenantId: published.platformTenantId,
          ...(customDomain ? { domainId: customDomain.id, domainHostname: customDomain.hostname } : {}),
        },
      });
      const updated = await getFunnelRow(database, auth.workspaceId, id);
      res.json({
        ...(await funnelDto(database, updated, config)),
        publicUrl: published.publicUrl,
      });
    },
  );

  return router;
}
