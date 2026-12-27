import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { AppDatabase } from "../../db/index.js";
import type { Config } from "../../config.js";
import { audit } from "../../audit.js";
import {
  AppError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "../../errors.js";
import { requireAuth, requireRole } from "../../auth/middleware.js";
import { decryptSecret, encryptSecret } from "../../security/credentials.js";
import {
  AdcomboApiError,
  adcomboOfferDto,
  getAdcomboOrdersStatus,
  testAdcomboConnection,
} from "./adcombo.js";

const catalog = [
  {
    key: "meta-pixel",
    name: "Facebook Meta",
    description: "Conecta Facebook Pixel, Conversions API y campañas de Meta para medir y optimizar conversiones.",
    category: "publicidad",
  },
  {
    key: "adcombo",
    name: "Adcombo",
    description: "Red CPA para conectar ofertas, afiliados y conversiones de Adcombo con tus funnels.",
    category: "cpa",
  },
] as const;

const catalogKeys = catalog.map((item) => item.key);

const optionalTrimmed = (max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const optionalNumber = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.coerce.number().finite().min(0).optional(),
);

const optionalCurrency = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{3}$/, "La moneda debe ser ISO 4217 de 3 letras"))
    .optional(),
);

const optionalHttpsUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string()
    .trim()
    .url("La URL de términos no es válida")
    .refine((value) => value.startsWith("https://"), "La URL de términos debe usar https://")
    .optional(),
);

const adcomboConfigureSchema = z
  .object({
    apiKey: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.string().trim().min(8).max(300).optional(),
    ),
  })
  .strict();

const adcomboOfferSchema = z
  .object({
    label: optionalTrimmed(120),
    offerId: z.coerce.number().int().positive().max(2147483647),
    countryCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{2}$/, "El país debe ser un código ISO de 2 letras")
      .transform((value) => value.toUpperCase()),
    price: z.coerce.number().finite().min(0),
    currency: optionalCurrency,
    variantId: optionalTrimmed(120),
    shipmentPrice: optionalNumber,
    policyUrl: optionalHttpsUrl,
    subacc: optionalTrimmed(100),
    subacc2: optionalTrimmed(100),
    subacc3: optionalTrimmed(100),
    subacc4: optionalTrimmed(100),
    utmSource: optionalTrimmed(150),
    utmMedium: optionalTrimmed(150),
    utmCampaign: optionalTrimmed(150),
    utmTerm: optionalTrimmed(150),
    utmContent: optionalTrimmed(150),
  })
  .strict();

const adcomboStatusSchema = z
  .object({
    orders: z.array(z.string().trim().min(1).max(100)).max(500).optional(),
    ts: z.coerce.number().int().positive().optional(),
    te: z.coerce.number().int().positive().optional(),
    currency: optionalCurrency,
    extraArgs: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    withBuyoutStatus: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) =>
      (value.orders && value.orders.length > 0) ||
      (value.ts !== undefined && value.te !== undefined),
    "Indica orders o el periodo ts + te",
  );

const metaPixelSchema = z
  .object({
    label: optionalTrimmed(120),
    pixelId: z
      .string()
      .trim()
      .regex(/^[0-9]{5,30}$/, "El ID del píxel debe contener solo números (5-30 dígitos)"),
  })
  .strict();

type AdcomboOfferInput = z.infer<typeof adcomboOfferSchema>;

function metaPixelDto(row: any) {
  return {
    id: row.id,
    label: typeof row.label === "string" && row.label.trim() ? row.label.trim() : `Píxel ${row.pixel_id}`,
    pixelId: row.pixel_id,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function adcomboOfferValues(input: AdcomboOfferInput) {
  return {
    label: input.label ?? null,
    adcombo_offer_id: input.offerId,
    country_code: input.countryCode,
    price: input.price,
    currency: input.currency ?? null,
    variant_id: input.variantId ?? null,
    shipment_price: input.shipmentPrice ?? null,
    policy_url: input.policyUrl ?? null,
    subacc: input.subacc ?? null,
    subacc2: input.subacc2 ?? null,
    subacc3: input.subacc3 ?? null,
    subacc4: input.subacc4 ?? null,
    utm_source: input.utmSource ?? null,
    utm_medium: input.utmMedium ?? null,
    utm_campaign: input.utmCampaign ?? null,
    utm_term: input.utmTerm ?? null,
    utm_content: input.utmContent ?? null,
  };
}

async function ensureCatalog(database: AppDatabase, workspaceId: string) {
  await database.db
    .deleteFrom("integrations")
    .where("workspace_id", "=", workspaceId)
    .where("key", "not in", catalogKeys)
    .execute();
  for (const item of catalog) {
    const exists = await database.db
      .selectFrom("integrations")
      .select("id")
      .where("workspace_id", "=", workspaceId)
      .where("key", "=", item.key)
      .executeTakeFirst();
    if (!exists) {
      await database.db
        .insertInto("integrations")
        .values({
          id: randomUUID(),
          workspace_id: workspaceId,
          key: item.key,
          status: "available",
          scopes: [],
        })
        .execute();
    }
  }
}

async function getIntegrationWithCredentials(
  database: AppDatabase,
  workspaceId: string,
  id: string,
) {
  const row = await database.db
    .selectFrom("integrations as i")
    .leftJoin("integration_credentials as c", "c.integration_id", "i.id")
    .selectAll("i")
    .select(["c.integration_id as credential_id"])
    .where("i.id", "=", id)
    .where("i.workspace_id", "=", workspaceId)
    .executeTakeFirst();
  if (!row) throw new NotFoundError("Integración");
  return row;
}

async function ensureAdcomboIntegration(database: AppDatabase, workspaceId: string, id: string) {
  const row = await ensureCatalogSafe(database, workspaceId, id);
  if (row.key !== "adcombo") throw new NotFoundError("Integración Adcombo");
  return row;
}

async function ensureCatalogSafe(database: AppDatabase, workspaceId: string, id: string) {
  await ensureCatalog(database, workspaceId);
  const row = await database.db
    .selectFrom("integrations")
    .selectAll()
    .where("id", "=", id)
    .where("workspace_id", "=", workspaceId)
    .executeTakeFirst();
  if (!row) throw new NotFoundError("Integración");
  return row;
}

async function ensureMetaIntegration(database: AppDatabase, workspaceId: string, id: string) {
  const row = await ensureCatalogSafe(database, workspaceId, id);
  if (row.key !== "meta-pixel") throw new NotFoundError("Integración Meta");
  return row;
}

async function offersForIntegration(database: AppDatabase, row: any) {
  if (row.key !== "adcombo") return [];
  const offers = await database.db
    .selectFrom("adcombo_offers")
    .selectAll()
    .where("workspace_id", "=", row.workspace_id)
    .where("integration_id", "=", row.id)
    .orderBy("created_at", "asc")
    .execute();
  return offers.map(adcomboOfferDto);
}

async function pixelsForIntegration(database: AppDatabase, row: any) {
  if (row.key !== "meta-pixel") return [];
  const pixels = await database.db
    .selectFrom("meta_pixels")
    .selectAll()
    .where("workspace_id", "=", row.workspace_id)
    .where("integration_id", "=", row.id)
    .orderBy("created_at", "asc")
    .execute();
  return pixels.map(metaPixelDto);
}

function integrationDto(row: any, extras: { offers?: any[]; pixels?: any[] } = {}) {
  const item = catalog.find((entry) => entry.key === row.key);
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    key: row.key,
    name: item?.name ?? row.key,
    description: item?.description ?? "",
    category: item?.category ?? "cpa",
    status: row.status,
    ...(row.connected_at ? { connectedAt: new Date(row.connected_at).toISOString() } : {}),
    ...(row.key === "adcombo"
      ? { hasApiKey: Boolean(row.credential_id), offers: extras.offers ?? [] }
      : {}),
    ...(row.key === "meta-pixel" ? { pixels: extras.pixels ?? [] } : {}),
  };
}

async function integrationDtoWithRelations(database: AppDatabase, row: any) {
  if (row.key === "adcombo") {
    return integrationDto(row, { offers: await offersForIntegration(database, row) });
  }
  if (row.key === "meta-pixel") {
    return integrationDto(row, { pixels: await pixelsForIntegration(database, row) });
  }
  return integrationDto(row);
}

function decryptAdcomboApiKey(serverConfig: Config, credential: any) {
  const decrypted = decryptSecret(serverConfig, credential);
  try {
    const parsed = JSON.parse(decrypted) as { apiKey?: unknown };
    if (typeof parsed.apiKey === "string" && parsed.apiKey) return parsed.apiKey;
  } catch {
    // Legacy/plain encrypted string.
  }
  return decrypted;
}

async function loadAdcomboCredentials(
  database: AppDatabase,
  serverConfig: Config,
  workspaceId: string,
  integrationId: string,
) {
  const row = await ensureAdcomboIntegration(database, workspaceId, integrationId);
  const credential = await database.db
    .selectFrom("integration_credentials")
    .selectAll()
    .where("integration_id", "=", row.id)
    .executeTakeFirst();
  if (!credential) throw new ValidationError("Adcombo no tiene API key configurada");
  return {
    row,
    apiKey: decryptAdcomboApiKey(serverConfig, credential),
  };
}

function mapAdcomboError(error: unknown) {
  if (!(error instanceof AdcomboApiError)) return error;
  if (error.status === 401) {
    return new AppError(422, "adcombo_invalid_api_key", "La API key de Adcombo no es válida.");
  }
  if (error.status === 429) {
    return new AppError(
      429,
      "adcombo_rate_limited",
      "Adcombo limitó las solicitudes. Espera unos minutos antes de reintentar.",
    );
  }
  if (error.status === 504) {
    return new ServiceUnavailableError(
      "Adcombo no respondió a tiempo. Intenta de nuevo.",
      "adcombo_timeout",
    );
  }
  return new AppError(
    502,
    "adcombo_error",
    `Adcombo devolvió un error: ${error.upstreamError}`,
  );
}

export function integrationRoutes(ctx: { database: AppDatabase; config: Config }) {
  const router = Router();
  const { database, config } = ctx;

  router.get("/", requireAuth, async (req, res) => {
    const auth = req.auth!;
    await ensureCatalog(database, auth.workspaceId);
    const rows = await database.db
      .selectFrom("integrations as i")
      .leftJoin("integration_credentials as c", "c.integration_id", "i.id")
      .selectAll("i")
      .select(["c.integration_id as credential_id"])
      .where("i.workspace_id", "=", auth.workspaceId)
      .orderBy("i.key", "asc")
      .execute();
    res.json(await Promise.all(rows.map((row: any) => integrationDtoWithRelations(database, row))));
  });

  router.put(
    "/:id/adcombo",
    requireAuth,
    requireRole("owner", "admin"),
    async (req, res) => {
      const auth = req.auth!;
      const input = adcomboConfigureSchema.parse(req.body);
      const row = await getIntegrationWithCredentials(database, auth.workspaceId, req.params.id);
      if (row.key !== "adcombo") throw new ValidationError("La integración no es Adcombo");
      if (!input.apiKey && !row.credential_id) {
        throw new ValidationError("La API key de Adcombo es obligatoria");
      }

      await database.db.transaction().execute(async (trx) => {
        if (input.apiKey) {
          const encrypted = encryptSecret(config, JSON.stringify({ apiKey: input.apiKey }));
          await trx
            .deleteFrom("integration_credentials")
            .where("integration_id", "=", row.id)
            .execute();
          await trx
            .insertInto("integration_credentials")
            .values({
              integration_id: row.id,
              ...encrypted,
            })
            .execute();
        }
        await trx
          .updateTable("integrations")
          .set({
            status: "connected",
            connected_at: row.connected_at ?? new Date(),
            updated_at: new Date(),
          })
          .where("id", "=", row.id)
          .execute();
      });

      const updated = await getIntegrationWithCredentials(database, auth.workspaceId, row.id);
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "integration.adcombo_configured",
        resourceType: "integration",
        resourceId: row.id,
        requestId: req.id,
        metadata: { apiKeyUpdated: Boolean(input.apiKey) },
      });
      res.json(await integrationDtoWithRelations(database, updated));
    },
  );

  router.get("/:id/meta/pixels", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const row = await ensureMetaIntegration(database, auth.workspaceId, req.params.id);
    const pixels = await database.db
      .selectFrom("meta_pixels")
      .selectAll()
      .where("workspace_id", "=", auth.workspaceId)
      .where("integration_id", "=", row.id)
      .orderBy("created_at", "asc")
      .execute();
    res.json(pixels.map(metaPixelDto));
  });

  router.post(
    "/:id/meta/pixels",
    requireAuth,
    requireRole("owner", "admin"),
    async (req, res) => {
      const auth = req.auth!;
      const input = metaPixelSchema.parse(req.body);
      const row = await ensureMetaIntegration(database, auth.workspaceId, req.params.id);
      const duplicate = await database.db
        .selectFrom("meta_pixels")
        .select("id")
        .where("integration_id", "=", row.id)
        .where("pixel_id", "=", input.pixelId)
        .executeTakeFirst();
      if (duplicate) {
        throw new ConflictError("Ya existe un píxel de Meta con ese ID");
      }
      const pixelRecordId = randomUUID();
      await database.db
        .insertInto("meta_pixels")
        .values({
          id: pixelRecordId,
          workspace_id: auth.workspaceId,
          integration_id: row.id,
          label: input.label ?? null,
          pixel_id: input.pixelId,
        })
        .execute();
      const created = await database.db
        .selectFrom("meta_pixels")
        .selectAll()
        .where("id", "=", pixelRecordId)
        .executeTakeFirstOrThrow();
      await database.db
        .updateTable("integrations")
        .set({
          status: "connected",
          connected_at: row.connected_at ?? new Date(),
          updated_at: new Date(),
        })
        .where("id", "=", row.id)
        .execute();
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "integration.meta_pixel_created",
        resourceType: "integration",
        resourceId: row.id,
        requestId: req.id,
        metadata: { pixelRecordId, pixelId: input.pixelId },
      });
      res.status(201).json(metaPixelDto(created));
    },
  );

  router.put(
    "/:id/meta/pixels/:pixelRecordId",
    requireAuth,
    requireRole("owner", "admin"),
    async (req, res) => {
      const auth = req.auth!;
      const input = metaPixelSchema.parse(req.body);
      const row = await ensureMetaIntegration(database, auth.workspaceId, req.params.id);
      const existing = await database.db
        .selectFrom("meta_pixels")
        .select(["id"])
        .where("id", "=", req.params.pixelRecordId)
        .where("integration_id", "=", row.id)
        .where("workspace_id", "=", auth.workspaceId)
        .executeTakeFirst();
      if (!existing) throw new NotFoundError("Píxel de Meta");
      const duplicate = await database.db
        .selectFrom("meta_pixels")
        .select("id")
        .where("integration_id", "=", row.id)
        .where("pixel_id", "=", input.pixelId)
        .where("id", "!=", existing.id)
        .executeTakeFirst();
      if (duplicate) {
        throw new ConflictError("Ya existe un píxel de Meta con ese ID");
      }
      await database.db
        .updateTable("meta_pixels")
        .set({
          label: input.label ?? null,
          pixel_id: input.pixelId,
          updated_at: new Date(),
        })
        .where("id", "=", existing.id)
        .execute();
      const updated = await database.db
        .selectFrom("meta_pixels")
        .selectAll()
        .where("id", "=", existing.id)
        .executeTakeFirstOrThrow();
      await database.db
        .updateTable("integrations")
        .set({
          status: "connected",
          connected_at: row.connected_at ?? new Date(),
          updated_at: new Date(),
        })
        .where("id", "=", row.id)
        .execute();
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "integration.meta_pixel_updated",
        resourceType: "integration",
        resourceId: row.id,
        requestId: req.id,
        metadata: { pixelRecordId: existing.id, pixelId: input.pixelId },
      });
      res.json(metaPixelDto(updated));
    },
  );

  router.delete(
    "/:id/meta/pixels/:pixelRecordId",
    requireAuth,
    requireRole("owner", "admin"),
    async (req, res) => {
      const auth = req.auth!;
      const row = await ensureMetaIntegration(database, auth.workspaceId, req.params.id);
      const existing = await database.db
        .selectFrom("meta_pixels")
        .select(["id"])
        .where("id", "=", req.params.pixelRecordId)
        .where("integration_id", "=", row.id)
        .where("workspace_id", "=", auth.workspaceId)
        .executeTakeFirst();
      if (!existing) throw new NotFoundError("Píxel de Meta");
      await database.db.deleteFrom("meta_pixels").where("id", "=", existing.id).execute();
      const remaining = await database.db
        .selectFrom("meta_pixels")
        .select((eb: any) => eb.fn.count("id").as("count"))
        .where("integration_id", "=", row.id)
        .executeTakeFirst();
      const remainingCount = Number((remaining as { count?: string | number } | undefined)?.count ?? 0);
      await database.db
        .updateTable("integrations")
        .set({
          status: remainingCount > 0 ? "connected" : "available",
          ...(remainingCount > 0
            ? { connected_at: row.connected_at ?? new Date() }
            : { connected_at: null }),
          updated_at: new Date(),
        })
        .where("id", "=", row.id)
        .execute();
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "integration.meta_pixel_deleted",
        resourceType: "integration",
        resourceId: row.id,
        requestId: req.id,
        metadata: { pixelRecordId: existing.id },
      });
      res.status(204).end();
    },
  );

  router.post(
    "/:id/adcombo/test",
    requireAuth,
    requireRole("owner", "admin"),
    async (req, res) => {
      const auth = req.auth!;
      const connection = await loadAdcomboCredentials(
        database,
        config,
        auth.workspaceId,
        req.params.id,
      );
      try {
        await testAdcomboConnection(config, connection.apiKey);
      } catch (error) {
        throw mapAdcomboError(error);
      }
      await database.db
        .updateTable("integrations")
        .set({ status: "connected", updated_at: new Date() })
        .where("id", "=", connection.row.id)
        .execute();
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "integration.adcombo_tested",
        resourceType: "integration",
        resourceId: connection.row.id,
        requestId: req.id,
        metadata: { ok: true },
      });
      res.json({ ok: true, status: "connected" });
    },
  );

  router.get("/:id/adcombo/offers", requireAuth, async (req, res) => {
    const auth = req.auth!;
    const row = await ensureAdcomboIntegration(database, auth.workspaceId, req.params.id);
    const offers = await database.db
      .selectFrom("adcombo_offers")
      .selectAll()
      .where("workspace_id", "=", auth.workspaceId)
      .where("integration_id", "=", row.id)
      .orderBy("created_at", "asc")
      .execute();
    res.json(offers.map(adcomboOfferDto));
  });

  router.post(
    "/:id/adcombo/offers",
    requireAuth,
    requireRole("owner", "admin"),
    async (req, res) => {
      const auth = req.auth!;
      const input = adcomboOfferSchema.parse(req.body);
      const row = await ensureAdcomboIntegration(database, auth.workspaceId, req.params.id);
      const duplicate = await database.db
        .selectFrom("adcombo_offers")
        .select("id")
        .where("integration_id", "=", row.id)
        .where("adcombo_offer_id", "=", input.offerId)
        .where("country_code", "=", input.countryCode)
        .executeTakeFirst();
      if (duplicate) {
        throw new ConflictError("Ya existe una oferta Adcombo con ese Offer ID y país");
      }
      const offerId = randomUUID();
      await database.db
        .insertInto("adcombo_offers")
        .values({
          id: offerId,
          workspace_id: auth.workspaceId,
          integration_id: row.id,
          ...adcomboOfferValues(input),
        })
        .execute();
      const created = await database.db
        .selectFrom("adcombo_offers")
        .selectAll()
        .where("id", "=", offerId)
        .executeTakeFirstOrThrow();
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "integration.adcombo_offer_created",
        resourceType: "integration",
        resourceId: row.id,
        requestId: req.id,
        metadata: {
          offerRecordId: offerId,
          adcomboOfferId: input.offerId,
          countryCode: input.countryCode,
        },
      });
      res.status(201).json(adcomboOfferDto(created));
    },
  );

  router.put(
    "/:id/adcombo/offers/:offerId",
    requireAuth,
    requireRole("owner", "admin"),
    async (req, res) => {
      const auth = req.auth!;
      const input = adcomboOfferSchema.parse(req.body);
      const row = await ensureAdcomboIntegration(database, auth.workspaceId, req.params.id);
      const existing = await database.db
        .selectFrom("adcombo_offers")
        .select(["id"])
        .where("id", "=", req.params.offerId)
        .where("integration_id", "=", row.id)
        .where("workspace_id", "=", auth.workspaceId)
        .executeTakeFirst();
      if (!existing) throw new NotFoundError("Oferta Adcombo");
      const duplicate = await database.db
        .selectFrom("adcombo_offers")
        .select("id")
        .where("integration_id", "=", row.id)
        .where("adcombo_offer_id", "=", input.offerId)
        .where("country_code", "=", input.countryCode)
        .where("id", "!=", existing.id)
        .executeTakeFirst();
      if (duplicate) {
        throw new ConflictError("Ya existe una oferta Adcombo con ese Offer ID y país");
      }
      await database.db
        .updateTable("adcombo_offers")
        .set({
          ...adcomboOfferValues(input),
          updated_at: new Date(),
        })
        .where("id", "=", existing.id)
        .execute();
      const updated = await database.db
        .selectFrom("adcombo_offers")
        .selectAll()
        .where("id", "=", existing.id)
        .executeTakeFirstOrThrow();
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "integration.adcombo_offer_updated",
        resourceType: "integration",
        resourceId: row.id,
        requestId: req.id,
        metadata: {
          offerRecordId: existing.id,
          adcomboOfferId: input.offerId,
          countryCode: input.countryCode,
        },
      });
      res.json(adcomboOfferDto(updated));
    },
  );

  router.delete(
    "/:id/adcombo/offers/:offerId",
    requireAuth,
    requireRole("owner", "admin"),
    async (req, res) => {
      const auth = req.auth!;
      const row = await ensureAdcomboIntegration(database, auth.workspaceId, req.params.id);
      const existing = await database.db
        .selectFrom("adcombo_offers")
        .select(["id"])
        .where("id", "=", req.params.offerId)
        .where("integration_id", "=", row.id)
        .where("workspace_id", "=", auth.workspaceId)
        .executeTakeFirst();
      if (!existing) throw new NotFoundError("Oferta Adcombo");
      await database.db.deleteFrom("adcombo_offers").where("id", "=", existing.id).execute();
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "integration.adcombo_offer_deleted",
        resourceType: "integration",
        resourceId: row.id,
        requestId: req.id,
        metadata: { offerRecordId: existing.id },
      });
      res.status(204).end();
    },
  );

  router.post(
    "/:id/adcombo/status",
    requireAuth,
    requireRole("owner", "admin"),
    async (req, res) => {
      const auth = req.auth!;
      const input = adcomboStatusSchema.parse(req.body);
      const connection = await loadAdcomboCredentials(
        database,
        config,
        auth.workspaceId,
        req.params.id,
      );
      let orders;
      try {
        orders = await getAdcomboOrdersStatus(config, connection.apiKey, input);
      } catch (error) {
        throw mapAdcomboError(error);
      }
      for (const order of orders) {
        await database.db
          .updateTable("adcombo_orders")
          .set({
            provider_status: typeof order.status === "string" ? order.status : null,
            response_payload: order as any,
            updated_at: new Date(),
          })
          .where("workspace_id", "=", auth.workspaceId)
          .where("integration_id", "=", connection.row.id)
          .where("adcombo_order_id", "=", String(order.order_id))
          .execute();
      }
      await audit(database, {
        workspaceId: auth.workspaceId,
        actorId: auth.userId,
        action: "integration.adcombo_status_synced",
        resourceType: "integration",
        resourceId: connection.row.id,
        requestId: req.id,
        metadata: { count: orders.length },
      });
      res.json({ orders });
    },
  );

  router.get("/:id/adcombo/orders", requireAuth, async (req, res) => {
    const auth = req.auth!;
    await ensureCatalog(database, auth.workspaceId);
    const row = await database.db
      .selectFrom("integrations")
      .select(["id", "key"])
      .where("id", "=", req.params.id)
      .where("workspace_id", "=", auth.workspaceId)
      .executeTakeFirst();
    if (!row || row.key !== "adcombo") throw new NotFoundError("Integración Adcombo");
    const requestedLimit = Number(req.query.limit ?? 50);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(100, Math.max(1, Math.floor(requestedLimit)))
      : 50;
    const orders = await database.db
      .selectFrom("adcombo_orders as ordinal")
      .leftJoin("adcombo_offers as offer", "offer.id", "ordinal.offer_id")
      .select([
        "ordinal.id",
        "ordinal.funnel_id",
        "ordinal.step_id",
        "ordinal.offer_id",
        "ordinal.adcombo_order_id",
        "ordinal.status",
        "ordinal.provider_status",
        "ordinal.is_double",
        "ordinal.warnings",
        "ordinal.error_code",
        "ordinal.error_message",
        "ordinal.created_at",
        "ordinal.updated_at",
        "offer.label as offer_label",
        "offer.adcombo_offer_id as adcombo_offer_id",
      ])
      .where("ordinal.workspace_id", "=", auth.workspaceId)
      .where("ordinal.integration_id", "=", row.id)
      .orderBy("ordinal.created_at", "desc")
      .limit(limit)
      .execute();
    res.json(
      orders.map((order: any) => ({
        id: order.id,
        funnelId: order.funnel_id,
        stepId: order.step_id,
        offerId: order.offer_id,
        offerLabel: order.offer_label,
        adcomboOfferId: order.adcombo_offer_id,
        adcomboOrderId: order.adcombo_order_id,
        status: order.status,
        providerStatus: order.provider_status,
        isDouble: order.is_double,
        warnings: order.warnings ?? [],
        errorCode: order.error_code,
        errorMessage: order.error_message,
        createdAt: new Date(order.created_at).toISOString(),
        updatedAt: new Date(order.updated_at).toISOString(),
      })),
    );
  });

  router.post("/:id/connect", requireAuth, requireRole("owner", "admin"), async (req, res) => {
    const auth = req.auth!;
    const row = await getIntegrationWithCredentials(database, auth.workspaceId, req.params.id);
    if (row.key === "meta-pixel") {
      throw new AppError(
        422,
        "meta_pixels_required",
        "Añade tus píxeles en la gestión de Píxeles; no hace falta conectar.",
      );
    }
    if (row.key === "adcombo") {
      throw new AppError(
        422,
        "adcombo_configuration_required",
        "Configura primero la API key de Adcombo",
      );
    }
    if (config.INTEGRATION_MODE !== "mock") {
      throw new ServiceUnavailableError(
        "OAuth todavía no está configurado. Usa INTEGRATION_MODE=mock en desarrollo.",
        "oauth_not_configured",
      );
    }
    await database.db
      .updateTable("integrations")
      .set({ status: "connected", connected_at: new Date(), updated_at: new Date() })
      .where("id", "=", row.id)
      .execute();
    const updated = await getIntegrationWithCredentials(database, auth.workspaceId, row.id);
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "integration.connected",
      resourceType: "integration",
      resourceId: row.id,
      requestId: req.id,
      metadata: { key: row.key, mode: config.INTEGRATION_MODE },
    });
    res.json(await integrationDtoWithRelations(database, updated));
  });

  router.post("/:id/disconnect", requireAuth, requireRole("owner", "admin"), async (req, res) => {
    const auth = req.auth!;
    const row = await getIntegrationWithCredentials(database, auth.workspaceId, req.params.id);
    await database.db.transaction().execute(async (trx) => {
      await trx
        .updateTable("integrations")
        .set({
          status: "available",
          connected_at: null,
          updated_at: new Date(),
        })
        .where("id", "=", row.id)
        .execute();
      await trx
        .deleteFrom("integration_credentials")
        .where("integration_id", "=", row.id)
        .execute();
      if (row.key === "meta-pixel") {
        await trx.deleteFrom("meta_pixels").where("integration_id", "=", row.id).execute();
      }
    });
    const updated = await getIntegrationWithCredentials(database, auth.workspaceId, row.id);
    await audit(database, {
      workspaceId: auth.workspaceId,
      actorId: auth.userId,
      action: "integration.disconnected",
      resourceType: "integration",
      resourceId: row.id,
      requestId: req.id,
      metadata: { key: row.key },
    });
    res.json(await integrationDtoWithRelations(database, updated));
  });

  return router;
}
