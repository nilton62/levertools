import { randomBytes, randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { AppDatabase } from "../../db/index.js";
import type { Config } from "../../config.js";
import type { Logger } from "../../logger.js";
import type { RateLimiters } from "../../security/rate-limit.js";
import type { PublishingProvider } from "../publishing/provider.js";
import { audit } from "../../audit.js";
import { ConflictError, NotFoundError } from "../../errors.js";
import { requireAuth, requireRole } from "../../auth/middleware.js";
import {
  cleanupDomainPublication,
  domainDnsRecords,
  ensurePlatformSubdomainAvailable,
  ensureSiteErrorPages,
  normalizeCustomDomain,
  normalizePlatformLabel,
  parsePublicationManifest,
  provisionCustomDomainTenant,
  provisionPlatformDomainTenant,
  siteIdForDomain,
  verifyDomainDns,
  type PublishContext,
} from "../publishing/service.js";

const createDomainSchema = z
  .object({
    hostname: z.string().trim().min(1).max(300),
    redirectApex: z.boolean().optional(),
    domainType: z.enum(["custom", "platform"]).optional(),
  })
  .strict();

function domainDto(config: Config, row: any) {
  const domainType = row.domain_type === "platform" ? "platform" : "custom";
  const isPlatform = domainType === "platform";
  const apexHostname =
    row.apex_hostname ?? (row.hostname.startsWith("www.") ? row.hostname.slice(4) : row.hostname);
  const redirectApex = isPlatform ? false : row.redirect_apex !== false;
  const baseRecords = isPlatform
    ? []
    : domainDnsRecords(config, {
        hostname: row.hostname,
        apexHostname,
        redirectApex,
        token: row.verification_token,
      });
  const acmValidation = Array.isArray(row.acm_validation) ? row.acm_validation : [];
  const acmRecords = isPlatform
    ? []
    : acmValidation
        .filter(
          (record: any) =>
            record && typeof record.name === "string" && typeof record.value === "string" &&
            record.status !== "SUCCESS",
        )
        .map((record: any) => {
          const fqdn = String(record.name).replace(/\.$/, "");
          const relative = fqdn.endsWith(`.${apexHostname}`)
            ? fqdn.slice(0, -(apexHostname.length + 1))
            : fqdn;
          return {
            type: String(record.type || "CNAME"),
            name: relative,
            fqdn,
            value: String(record.value).replace(/\.$/, ""),
            ttl: 300,
            note: `Host relativo: ${relative} (no agregues el dominio dos veces). Validación DNS del certificado ACM.`,
          };
        });
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    hostname: row.hostname,
    domainType,
    siteId: row.site_id,
    status: row.status,
    isPrimary: row.is_primary,
    ...(isPlatform
      ? {}
      : {
          redirectApex,
          redirectHostname: apexHostname,
        }),
    ...(row.verified_at ? { verifiedAt: new Date(row.verified_at).toISOString() } : {}),
    createdAt: new Date(row.created_at).toISOString(),
    dnsRecords: [...baseRecords, ...acmRecords],
    ...(row.error_code ? { verificationError: row.error_code } : {}),
    ...(row.error_message ? { verificationMessage: row.error_message } : {}),
  };
}

export function domainRoutes(ctx: {
  database: AppDatabase;
  config: Config;
  limiters: RateLimiters;
  logger: Logger;
  publisher: PublishingProvider;
}) {
  const router = Router();
  const { database, config, limiters, logger, publisher } = ctx;
  const publishCtx: PublishContext = { database, config, logger, publisher };

  router.get("/", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const rows = await database.db
      .selectFrom("domains")
      .selectAll()
      .where("workspace_id", "=", auth.workspaceId)
      .where("deleted_at", "is", null)
      .orderBy("created_at", "asc")
      .execute();
    res.json(rows.map((row: any) => domainDto(config, row)));
  });

  router.post("/", requireAuth, requireRole("owner", "admin"), async (req, res) => {
    const auth = req.auth!;
    const input = createDomainSchema.parse(req.body ?? {});
    const domainType = input.domainType ?? "custom";
    const id = randomUUID();
    const token = randomBytes(24).toString("base64url");

    if (domainType === "platform") {
      const normalized = normalizePlatformLabel(input.hostname, config);
      await ensurePlatformSubdomainAvailable(database, normalized.hostname, normalized.label);
      await database.db
        .insertInto("domains")
        .values({
          id,
          workspace_id: auth.workspaceId,
          hostname: normalized.hostname,
          domain_type: "platform",
          apex_hostname: null,
          redirect_apex: false,
          site_id: siteIdForDomain(id),
          status: "pending",
          is_primary: false,
          verification_token: token,
        })
        .execute();
      const inserted = await database.db
        .selectFrom("domains")
        .selectAll()
        .where("id", "=", id)
        .executeTakeFirstOrThrow();
      const provisioned = await provisionPlatformDomainTenant(publishCtx, inserted);
      await database.db
        .updateTable("domains")
        .set({ ...provisioned.record, last_checked_at: new Date() })
        .where("id", "=", id)
        .execute();
      const row = await database.db
        .selectFrom("domains")
        .selectAll()
        .where("id", "=", id)
        .executeTakeFirstOrThrow();
      await ensureSiteErrorPages(publishCtx, row.site_id);
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "domain.created",
        resourceType: "domain",
        resourceId: id,
        requestId: req.id,
        metadata: {
          hostname: normalized.hostname,
          domainType: "platform",
          label: normalized.label,
          status: row.status,
        },
      });
      res.status(201).json(domainDto(config, row));
      return;
    }

    const normalized = normalizeCustomDomain(input.hostname, config);
    const existing = await database.db
      .selectFrom("domains")
      .select("id")
      .where("hostname", "=", normalized.hostname)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (existing) throw new ConflictError("El dominio ya está conectado", "domain_exists");

    const redirectApex = input.redirectApex ?? true;
    await database.db
      .insertInto("domains")
      .values({
        id,
        workspace_id: auth.workspaceId,
        hostname: normalized.hostname,
        domain_type: "custom",
        apex_hostname: normalized.apexHostname,
        redirect_apex: redirectApex,
        site_id: siteIdForDomain(id),
        status: "pending",
        is_primary: false,
        verification_token: token,
      })
      .execute();
    const row = await database.db.selectFrom("domains").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "domain.created",
      resourceType: "domain",
      resourceId: id,
      requestId: req.id,
      metadata: {
        hostname: normalized.hostname,
        domainType: "custom",
        apexHostname: normalized.apexHostname,
        redirectApex,
      },
    });
    res.status(201).json(domainDto(config, row));
  });

  router.post(
    "/:id/verify",
    requireAuth,
    requireRole("owner", "admin"),
    limiters.domainVerify,
    async (req, res) => {
      const auth = req.auth!;
      const id = z.string().uuid().parse(req.params.id);
      const row = await database.db
        .selectFrom("domains")
        .selectAll()
        .where("id", "=", id)
        .where("workspace_id", "=", auth.workspaceId)
        .where("deleted_at", "is", null)
        .executeTakeFirst();
      if (!row) throw new NotFoundError("Dominio");

      await database.db
        .updateTable("domains")
        .set({ status: "verifying", last_checked_at: new Date(), error_code: null, error_message: null })
        .where("id", "=", id)
        .execute();

      if (row.domain_type === "platform") {
        const provisioned = await provisionPlatformDomainTenant(publishCtx, {
          ...row,
          status: "verifying",
        });
        await database.db
          .updateTable("domains")
          .set({ ...provisioned.record, last_checked_at: new Date() })
          .where("id", "=", id)
          .execute();
      } else {
        const dnsResult = await verifyDomainDns(config, row as any);
        if (!dnsResult.ok) {
          await database.db
            .updateTable("domains")
            .set({
              status: "error",
              verified_at: null,
              last_checked_at: new Date(),
              error_code: dnsResult.code ?? "dns_not_found",
              error_message: dnsResult.message ?? "No pudimos verificar los registros DNS del dominio.",
            })
            .where("id", "=", id)
            .execute();
        } else {
          const provisioned = await provisionCustomDomainTenant(publishCtx, {
            ...row,
            status: "verifying",
          });
          const record = provisioned.record;
          await database.db
            .updateTable("domains")
            .set({
              cf_tenant_id: record.cf_tenant_id,
              status: record.status,
              error_code: record.error_code,
              error_message: record.error_message,
              verified_at: record.verified_at,
              ...(record.redirect_apex !== undefined ? { redirect_apex: record.redirect_apex } : {}),
              ...(record.acm_certificate_arn !== undefined
                ? { acm_certificate_arn: record.acm_certificate_arn }
                : {}),
              ...(record.acm_validation !== undefined
                ? { acm_validation: JSON.stringify(record.acm_validation) }
                : {}),
              last_checked_at: new Date(),
            })
            .where("id", "=", id)
            .execute();
        }
      }

      const updated = await database.db.selectFrom("domains").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
      if (updated.status === "active") {
        await ensureSiteErrorPages(publishCtx, updated.site_id);
      }
      const ok = updated.status === "active";
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "domain.verified",
        resourceType: "domain",
        resourceId: id,
        outcome: ok ? "allowed" : "error",
        requestId: req.id,
        metadata: {
          hostname: row.hostname,
          status: updated.status,
          ...(updated.error_code ? { errorCode: updated.error_code } : {}),
        },
      });
      res.json(domainDto(config, updated));
    },
  );

  router.patch("/:id/primary", requireAuth, requireRole("owner", "admin"), async (req, res) => {
    const auth = req.auth!;
    const id = z.string().uuid().parse(req.params.id);
    const row = await database.db
      .selectFrom("domains")
      .selectAll()
      .where("id", "=", id)
      .where("workspace_id", "=", auth.workspaceId)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (!row) throw new NotFoundError("Dominio");
    if (row.status !== "active") throw new ConflictError("El dominio debe estar activo", "domain_not_active");
    await database.db.transaction().execute(async (trx) => {
      await trx
        .updateTable("domains")
        .set({ is_primary: false })
        .where("workspace_id", "=", auth.workspaceId)
        .execute();
      await trx.updateTable("domains").set({ is_primary: true }).where("id", "=", id).execute();
    });
    const updated = await database.db.selectFrom("domains").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "domain.primary_changed",
      resourceType: "domain",
      resourceId: id,
      requestId: req.id,
    });
    res.json(domainDto(config, updated));
  });

  router.delete("/:id", requireAuth, requireRole("owner", "admin"), async (req, res) => {
    const auth = req.auth!;
    const id = z.string().uuid().parse(req.params.id);
    const row = await database.db
      .selectFrom("domains")
      .selectAll()
      .where("id", "=", id)
      .where("workspace_id", "=", auth.workspaceId)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (!row) throw new NotFoundError("Dominio");
    if (row.is_primary) throw new ConflictError("Elige otro dominio principal antes de borrar", "primary_domain_required");

    const affected = await database.db
      .selectFrom("funnels")
      .selectAll()
      .where("workspace_id", "=", auth.workspaceId)
      .where("domain_id", "=", id)
      .where("deleted_at", "is", null)
      .execute();

    // Solo se elimina el tenant/archivos/certificado del dominio borrado.
    // Los funnels afectados siguen publicados en su subdominio automático de Levertools.
    await cleanupDomainPublication(publishCtx, row);

    await database.db.transaction().execute(async (trx) => {
      for (const funnel of affected) {
        const publication = await trx
          .selectFrom("funnel_publications")
          .select(["id", "published_manifest"])
          .where("funnel_id", "=", funnel.id)
          .where("workspace_id", "=", auth.workspaceId)
          .where("unpublished_at", "is", null)
          .orderBy("published_at", "desc")
          .limit(1)
          .executeTakeFirst();
        if (publication) {
          const manifest = parsePublicationManifest(publication.published_manifest);
          const targets = manifest.targets.filter(
            (target) => target.siteId !== row.site_id && target.domainId !== id,
          );
          await trx
            .updateTable("funnel_publications")
            .set({ published_manifest: { ...manifest, targets } })
            .where("id", "=", publication.id)
            .execute();
        }
        await trx
          .updateTable("funnels")
          .set({ domain_id: null, updated_at: new Date() })
          .where("id", "=", funnel.id)
          .where("workspace_id", "=", auth.workspaceId)
          .execute();
      }
      await trx.deleteFrom("domains").where("id", "=", id).execute();
    });
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "domain.deleted",
      resourceType: "domain",
      resourceId: id,
      requestId: req.id,
    });
    res.status(204).end();
  });

  return router;
}
