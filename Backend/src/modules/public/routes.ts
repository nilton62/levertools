import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { sql } from "kysely";
import { z } from "zod";
import type { AppDatabase } from "../../db/index.js";
import type { Config } from "../../config.js";
import type { RateLimiters } from "../../security/rate-limit.js";
import { AppError, NotFoundError } from "../../errors.js";
import { audit } from "../../audit.js";
import { hashIp } from "../../auth/session.js";
import { renderFreeformDocument } from "../ai/freeform.js";
import { decryptSecret } from "../../security/credentials.js";
import {
  AdcomboApiError,
  adcomboConfigFromOfferRow,
  checkAdcomboDuplicate,
  createAdcomboOrder,
  updateAdcomboOrder,
} from "../integrations/adcombo.js";
import {
  blockPageCss as pageCss,
  escapeHtml as esc,
  metaPixelSnippet,
  renderBlocks,
} from "../publishing/render.js";

export async function publicPageHandler(
  database: AppDatabase,
  req: Request,
  res: Response,
) {
  const slug = String(req.params.slug ?? "");
  const funnel = await database.db
    .selectFrom("funnels")
    .selectAll()
    .where("slug", "=", slug)
    .where("status", "=", "published")
    .where("deleted_at", "is", null)
    .executeTakeFirst();
  if (!funnel) throw new NotFoundError("Página");
  const publication = await database.db
    .selectFrom("funnel_publications")
    .selectAll()
    .where("funnel_id", "=", funnel.id)
    .where("unpublished_at", "is", null)
    .orderBy("published_at", "desc")
    .limit(1)
    .executeTakeFirst();
  if (!publication) throw new NotFoundError("Publicación");

  await database.db
    .updateTable("funnels")
    .set({ visitors: sql`visitors + 1` })
    .where("id", "=", funnel.id)
    .execute();

  const snapshot = publication.schema_snapshot as {
    funnel?: { metaPixelId?: string | null };
    steps?: Array<{
      id?: string;
      blocks?: unknown[];
      renderMode?: string;
      artifactPatches?: unknown[];
      freeform?: {
        html: string;
        css: string;
        js: string;
        manifest?: { meta: { title: string; description: string }; blocks: unknown[] };
        patches?: unknown[];
      };
    }>;
    blocks?: unknown[];
  };
  const steps = snapshot.steps ?? [];
  const rawStep = Array.isArray(req.query.step) ? req.query.step[0] : req.query.step;
  const parsedStep = Number.parseInt(String(rawStep ?? "1"), 10);
  const requestedIndex = Number.isFinite(parsedStep) && parsedStep > 0 ? parsedStep - 1 : 0;
  const selectedIndex = steps.length ? Math.min(requestedIndex, steps.length - 1) : 0;
  const selectedStep = steps[selectedIndex];
  const nextStepUrl =
    steps[selectedIndex + 1] !== undefined ? `?step=${selectedIndex + 2}` : undefined;
  const metaPixelId =
    (snapshot.funnel?.metaPixelId && /^[0-9]{5,30}$/.test(snapshot.funnel.metaPixelId)
      ? snapshot.funnel.metaPixelId
      : null) ??
    (typeof funnel.meta_pixel_id === "string" && /^[0-9]{5,30}$/.test(funnel.meta_pixel_id)
      ? funnel.meta_pixel_id
      : null);
  const pixelSnippet = metaPixelSnippet(metaPixelId);

  if (selectedStep?.renderMode === "freeform" && selectedStep.freeform) {
    const document = renderFreeformDocument(
      selectedStep.freeform as any,
      (selectedStep.freeform.patches ?? selectedStep.artifactPatches ?? []) as any,
      {
        funnelId: funnel.id,
        stepId: selectedStep.id ?? null,
        ...(nextStepUrl ? { nextStepUrl } : {}),
      },
    );
    const html = pixelSnippet ? document.replace("</body>", `${pixelSnippet}\n</body>`) : document;
    res.setHeader(
      "Content-Security-Policy",
      "sandbox allow-scripts allow-forms; default-src 'self' https: data: blob:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline' https:; img-src 'self' data: https: blob:; font-src 'self' data: https:; form-action 'self' https:; base-uri 'self'; frame-ancestors 'none'",
    );
    res.type("html").send(html);
    return;
  }
  const blocks = selectedStep?.blocks ?? snapshot.blocks ?? [];
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(funnel.name)}</title><style>${pageCss}</style></head>
<body><main>${renderBlocks(blocks, { funnelId: funnel.id, stepId: selectedStep?.id })}</main>${pixelSnippet}</body></html>`;
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'unsafe-inline'; img-src 'self' data: https:; frame-src https://www.youtube.com https://player.vimeo.com; script-src 'self' 'unsafe-inline' https://connect.facebook.net; connect-src 'self' https:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  );
  res.type("html").send(html);
}

const leadSchema = z.object({
  funnelId: z.string().uuid(),
  stepId: z.string().uuid().optional(),
  email: z.string().trim().email().max(254),
  consent: z.preprocess((value) => value === true || value === "true" || value === "on", z.boolean()),
  website: z.string().optional(),
  fields: z.record(z.string(), z.unknown()).optional(),
});

const eventSchema = z.object({
  funnelId: z.string().uuid(),
  stepId: z.string().uuid().optional(),
  type: z.enum(["view", "conversion"]),
});

const optionalTrimmed = (max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const adcomboOrderSchema = z
  .object({
    funnelId: z.string().uuid(),
    stepId: z.string().uuid().optional(),
    offerId: z.string().uuid().optional(),
    website: z.string().max(200).optional(),
    phone: z.string().trim().min(1).max(60),
    name: optionalTrimmed(150),
    email: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.string().trim().email().max(254).optional(),
    ),
    address: optionalTrimmed(500),
    street: optionalTrimmed(200),
    house: optionalTrimmed(50),
    housing: optionalTrimmed(50),
    apartment: optionalTrimmed(50),
    entrance: optionalTrimmed(50),
    floor: optionalTrimmed(50),
    district: optionalTrimmed(150),
    locality: optionalTrimmed(150),
    city: optionalTrimmed(150),
    postal_code: optionalTrimmed(30),
    comment: optionalTrimmed(500),
    quantity: z.preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z.coerce.number().int().min(1).max(100).optional(),
    ),
    click_id: optionalTrimmed(200),
    utm_source: optionalTrimmed(200),
    utm_medium: optionalTrimmed(200),
    utm_campaign: optionalTrimmed(200),
    utm_term: optionalTrimmed(200),
    utm_content: optionalTrimmed(200),
    base_url: optionalTrimmed(1000),
    referrer: optionalTrimmed(1000),
  })
  .passthrough();

const adcomboDuplicateSchema = z
  .object({
    funnelId: z.string().uuid(),
    offerId: z.string().uuid().optional(),
    phone: z.string().trim().min(1).max(60),
  })
  .strict();

const adcomboOrderUpdateSchema = z
  .object({
    funnelId: z.string().uuid(),
    email: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.string().trim().email().max(254).optional(),
    ),
    address: optionalTrimmed(500),
    cc: z
      .record(z.string().regex(/^cc_[a-zA-Z0-9_]{1,60}$/), z.string().trim().max(300))
      .optional(),
  })
  .strict()
  .refine(
    (value) =>
      Boolean(value.email) || Boolean(value.address) || Boolean(value.cc && Object.keys(value.cc).length),
    "Indica al menos un dato para actualizar",
  );

function decryptAdcomboApiKey(serverConfig: Config, row: any) {
  const decrypted = decryptSecret(serverConfig, {
    key_id: row.credential_key_id || "aes-256-gcm:v1",
    iv: row.credential_iv,
    tag: row.credential_tag,
    ciphertext: row.credential_ciphertext,
  });
  try {
    const parsed = JSON.parse(decrypted) as { apiKey?: unknown };
    if (typeof parsed.apiKey === "string" && parsed.apiKey) return parsed.apiKey;
  } catch {
    // Encrypted plain string fallback.
  }
  return decrypted;
}

async function getAdcomboPublicContext(
  database: AppDatabase,
  serverConfig: Config,
  funnelId: string,
) {
  const funnel = await database.db
    .selectFrom("funnels")
    .select(["id", "workspace_id", "slug"])
    .where("id", "=", funnelId)
    .where("status", "=", "published")
    .where("deleted_at", "is", null)
    .executeTakeFirst();
  if (!funnel) throw new NotFoundError("Funnel publicado");
  const integration = await database.db
    .selectFrom("integrations as i")
    .leftJoin("integration_credentials as c", "c.integration_id", "i.id")
    .selectAll("i")
    .select([
      "c.key_id as credential_key_id",
      "c.iv as credential_iv",
      "c.tag as credential_tag",
      "c.ciphertext as credential_ciphertext",
    ])
    .where("i.workspace_id", "=", funnel.workspace_id)
    .where("i.key", "=", "adcombo")
    .executeTakeFirst();
  if (!integration || integration.status !== "connected") {
    throw new AppError(422, "adcombo_not_configured", "Adcombo no está conectado para este funnel.");
  }
  if (!integration.credential_ciphertext) {
    throw new AppError(422, "adcombo_not_configured", "Adcombo no tiene API key configurada.");
  }
  return {
    funnel,
    integration,
    apiKey: decryptAdcomboApiKey(serverConfig, integration),
  };
}

async function resolveAdcomboOffer(
  database: AppDatabase,
  workspaceId: string,
  integrationId: string,
  offerId: string | undefined,
) {
  let offer: any;
  if (offerId) {
    offer = await database.db
      .selectFrom("adcombo_offers")
      .selectAll()
      .where("id", "=", offerId)
      .where("workspace_id", "=", workspaceId)
      .where("integration_id", "=", integrationId)
      .executeTakeFirst();
    if (!offer) {
      throw new AppError(
        422,
        "adcombo_offer_not_found",
        "La oferta Adcombo seleccionada no está disponible.",
      );
    }
  } else {
    const offers = await database.db
      .selectFrom("adcombo_offers")
      .selectAll()
      .where("workspace_id", "=", workspaceId)
      .where("integration_id", "=", integrationId)
      .orderBy("created_at", "asc")
      .execute();
    if (!offers.length) {
      throw new AppError(
        422,
        "adcombo_offers_not_configured",
        "No hay ofertas de Adcombo configuradas.",
      );
    }
    if (offers.length > 1) {
      throw new AppError(
        422,
        "adcombo_offer_required",
        "Selecciona una oferta de Adcombo en el formulario.",
      );
    }
    offer = offers[0];
  }
  return { offer, config: adcomboConfigFromOfferRow(offer) };
}

function mapAdcomboPublicError(error: unknown) {
  if (!(error instanceof AdcomboApiError)) return error;
  const lower = error.upstreamError.toLowerCase();
  if (error.status === 401) {
    return new AppError(
      503,
      "adcombo_not_available",
      "El pedido no está disponible ahora. Intenta más tarde.",
    );
  }
  if (lower.includes("wrong_phone")) {
    return new AppError(
      422,
      "adcombo_wrong_phone",
      "Revisa el número de teléfono e intenta de nuevo.",
    );
  }
  if (lower.includes("blacklist")) {
    return new AppError(
      422,
      "adcombo_rejected",
      "No pudimos procesar este pedido. Revisa los datos o intenta con otro número.",
    );
  }
  if (
    ["offer_not_found", "offer_stopped", "offer_not_allowed", "broker_offer_not_allowed"].some(
      (reason) => lower.includes(reason),
    )
  ) {
    return new AppError(
      503,
      "adcombo_offer_unavailable",
      "Esta oferta no está disponible ahora. Intenta más tarde.",
    );
  }
  if (lower.includes("wrong_variant_id")) {
    return new AppError(
      503,
      "adcombo_offer_unavailable",
      "La oferta no está disponible con la configuración actual.",
    );
  }
  if (lower.includes("wrong ip address")) {
    return new AppError(
      422,
      "adcombo_wrong_ip",
      "No pudimos validar la ubicación de la conexión. Intenta desde otra red.",
    );
  }
  if (error.status === 400 && lower.includes("missing required param")) {
    return new AppError(
      422,
      "adcombo_invalid_data",
      "Faltan datos obligatorios para crear el pedido.",
    );
  }
  if (error.status === 520) {
    return new AppError(
      502,
      "adcombo_upstream_error",
      "Adcombo no pudo procesar el pedido. Intenta de nuevo.",
    );
  }
  return new AppError(502, "adcombo_error", "No pudimos crear el pedido. Intenta de nuevo.");
}

function safeHttpUrl(value: string | undefined | null) {
  if (!value) return undefined;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? value : undefined;
  } catch {
    return undefined;
  }
}

function requestIp(req: Request) {
  const raw = req.ip ?? "";
  return raw.startsWith("::ffff:") ? raw.slice(7) : raw;
}

export function publicApiRoutes(ctx: {
  database: AppDatabase;
  config: Config;
  limiters: RateLimiters;
  logger?: { warn: (obj: unknown, msg?: string) => void };
}) {
  const router = Router();
  const { database, config, limiters, logger } = ctx;

  router.post("/leads", limiters.publicLead, async (req, res) => {
    const input = leadSchema.parse(req.body);
    if (input.website) return res.status(201).json({ id: randomUUID() });
    const funnel = await database.db
      .selectFrom("funnels")
      .select(["id", "workspace_id", "status"])
      .where("id", "=", input.funnelId)
      .where("status", "=", "published")
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (!funnel) throw new NotFoundError("Funnel publicado");
    const steps = await database.db
      .selectFrom("funnel_steps")
      .select("id")
      .where("funnel_id", "=", funnel.id)
      .where("workspace_id", "=", funnel.workspace_id)
      .execute();
    const step = input.stepId ? steps.find((row: any) => row.id === input.stepId) : steps[0];
    if (!step) throw new NotFoundError("Paso");

    const leadId = randomUUID();
    await database.db.transaction().execute(async (trx) => {
      await trx
        .insertInto("leads")
        .values({
          id: leadId,
          workspace_id: funnel.workspace_id,
          funnel_id: funnel.id,
          step_id: step.id,
          email: input.email.toLowerCase(),
          consent: input.consent,
          payload: input.fields ?? {},
          ip_hash: hashIp(req.ip, config.SESSION_SECRET),
        })
        .execute();
      await trx
        .updateTable("funnels")
        .set({ conversions: sql`conversions + 1` })
        .where("id", "=", funnel.id)
        .execute();
    });
    await audit(database, {
      workspaceId: funnel.workspace_id,
      action: "lead.created",
      resourceType: "funnel",
      resourceId: funnel.id,
      outcome: "allowed",
      requestId: req.id,
      metadata: { leadId },
    });
    res.status(201).json({ id: leadId });
  });

  router.post("/events", async (req, res) => {
    const input = eventSchema.parse(req.body);
    const funnel = await database.db
      .selectFrom("funnels")
      .select(["id"])
      .where("id", "=", input.funnelId)
      .where("status", "=", "published")
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    if (!funnel) throw new NotFoundError("Funnel publicado");
    if (input.type === "view") {
      await database.db.updateTable("funnels").set({ visitors: sql`visitors + 1` }).where("id", "=", funnel.id).execute();
    } else {
      await database.db.updateTable("funnels").set({ conversions: sql`conversions + 1` }).where("id", "=", funnel.id).execute();
    }
    res.status(204).end();
  });

  router.post("/adcombo/orders", limiters.publicOrder, async (req, res) => {
    const input = adcomboOrderSchema.parse(req.body);
    if (input.website) {
      return res.json({ ok: true, orderId: null, isDouble: false, warnings: [] });
    }
    const phoneDigits = input.phone.replace(/\D/g, "");
    if (phoneDigits.length < 6) {
      throw new AppError(
        422,
        "adcombo_wrong_phone",
        "Revisa el número de teléfono e intenta de nuevo.",
      );
    }
    const context = await getAdcomboPublicContext(database, config, input.funnelId);
    const { offer, config: adcomboConfig } = await resolveAdcomboOffer(
      database,
      context.funnel.workspace_id,
      context.integration.id,
      input.offerId,
    );
    let stepId: string | null;
    if (input.stepId) {
      const step = await database.db
        .selectFrom("funnel_steps")
        .select("id")
        .where("id", "=", input.stepId)
        .where("funnel_id", "=", context.funnel.id)
        .executeTakeFirst();
      if (!step) throw new AppError(422, "validation_failed", "El paso no pertenece al funnel.");
      stepId = step.id;
    } else {
      const firstStep = await database.db
        .selectFrom("funnel_steps")
        .select("id")
        .where("funnel_id", "=", context.funnel.id)
        .orderBy("position", "asc")
        .limit(1)
        .executeTakeFirst();
      stepId = firstStep?.id ?? null;
    }

    const ip = requestIp(req) || "0.0.0.0";
    const baseUrl =
      safeHttpUrl(input.base_url) ??
      `${config.PUBLIC_APP_URL.replace(/\/+$/, "")}/p/${context.funnel.slug}`;
    const referrer = safeHttpUrl(input.referrer) ?? safeHttpUrl(req.get("referer")) ?? "";
    const internalOrderId = randomUUID();
    const requestPayload = {
      funnelId: context.funnel.id,
      stepId,
      offerId: offer.id,
      adcomboOfferId: adcomboConfig.offerId,
      phone: input.phone,
      name: input.name,
      email: input.email,
      address: input.address,
      street: input.street,
      house: input.house,
      housing: input.housing,
      apartment: input.apartment,
      entrance: input.entrance,
      floor: input.floor,
      district: input.district,
      locality: input.locality,
      city: input.city,
      postal_code: input.postal_code,
      comment: input.comment,
      quantity: input.quantity ?? 1,
      click_id: input.click_id,
      utm_source: input.utm_source,
      utm_medium: input.utm_medium,
      utm_campaign: input.utm_campaign,
      utm_term: input.utm_term,
      utm_content: input.utm_content,
      base_url: baseUrl,
      referrer,
    };
    const ipHash = hashIp(ip, config.SESSION_SECRET);

    try {
      const data = await createAdcomboOrder(config, context.apiKey, adcomboConfig, {
        phone: input.phone,
        name: input.name,
        email: input.email,
        address: input.address,
        street: input.street,
        house: input.house,
        housing: input.housing,
        apartment: input.apartment,
        entrance: input.entrance,
        floor: input.floor,
        district: input.district,
        locality: input.locality,
        city: input.city,
        postalCode: input.postal_code,
        comment: input.comment,
        quantity: input.quantity ?? 1,
        ip,
        baseUrl,
        referrer,
        internalOrderId,
        clickId: input.click_id,
        utmSource: input.utm_source,
        utmMedium: input.utm_medium,
        utmCampaign: input.utm_campaign,
        utmTerm: input.utm_term,
        utmContent: input.utm_content,
      });
      const orderStatus = data.async_save ? "async_save" : data.is_double ? "duplicate" : "created";
      const warnings = Array.isArray(data.warning) ? data.warning.map(String) : [];
      await database.db
        .insertInto("adcombo_orders")
        .values({
          id: internalOrderId,
          workspace_id: context.funnel.workspace_id,
          integration_id: context.integration.id,
          funnel_id: context.funnel.id,
          step_id: stepId,
          offer_id: offer.id,
          adcombo_order_id: String(data.order_id),
          status: orderStatus,
          is_double: Boolean(data.is_double),
          // node-postgres serializa arrays JS como arrays de PostgreSQL, no como JSONB.
          warnings: JSON.stringify(warnings),
          request_payload: requestPayload,
          response_payload: data as any,
          ip_hash: ipHash,
        })
        .execute();
      await audit(database, {
        workspaceId: context.funnel.workspace_id,
        action: "adcombo.order_created",
        resourceType: "funnel",
        resourceId: context.funnel.id,
        requestId: req.id,
        outcome: "allowed",
        metadata: {
          integrationId: context.integration.id,
          internalOrderId,
          orderId: data.order_id,
          isDouble: Boolean(data.is_double),
          asyncSave: Boolean(data.async_save),
        },
      });
      res.json({
        ok: true,
        orderId: data.order_id,
        internalOrderId,
        isDouble: Boolean(data.is_double),
        asyncSave: Boolean(data.async_save),
        warnings,
      });
    } catch (error) {
      const mapped = mapAdcomboPublicError(error);
      logger?.warn(
        {
          integration: "adcombo",
          funnelId: context.funnel.id,
          status: error instanceof AdcomboApiError ? error.status : undefined,
          upstreamError: error instanceof AdcomboApiError ? error.upstreamError.slice(0, 300) : undefined,
        },
        "adcombo order creation failed",
      );
      await database.db
        .insertInto("adcombo_orders")
        .values({
          id: internalOrderId,
          workspace_id: context.funnel.workspace_id,
          integration_id: context.integration.id,
          funnel_id: context.funnel.id,
          step_id: stepId,
          offer_id: offer.id,
          status: "error",
          error_code: mapped instanceof AppError ? mapped.code : "adcombo_error",
          error_message:
            mapped instanceof Error ? mapped.message.slice(0, 500) : "Error creando pedido Adcombo",
          request_payload: requestPayload,
          response_payload:
            error instanceof AdcomboApiError
              ? { status: error.status, upstreamError: error.upstreamError.slice(0, 500) }
              : {},
          ip_hash: ipHash,
        })
        .execute()
        .catch(() => undefined);
      throw mapped;
    }
  });

  router.post("/adcombo/check-duplicate", limiters.publicOrder, async (req, res) => {
    const input = adcomboDuplicateSchema.parse(req.body);
    const phoneDigits = input.phone.replace(/\D/g, "");
    if (phoneDigits.length < 6) {
      throw new AppError(
        422,
        "adcombo_wrong_phone",
        "Revisa el número de teléfono e intenta de nuevo.",
      );
    }
    const context = await getAdcomboPublicContext(database, config, input.funnelId);
    const { config: adcomboConfig } = await resolveAdcomboOffer(
      database,
      context.funnel.workspace_id,
      context.integration.id,
      input.offerId,
    );
    try {
      const isDuplicate = await checkAdcomboDuplicate(
        config,
        context.apiKey,
        adcomboConfig.offerId,
        input.phone,
      );
      res.json({ isDuplicate });
    } catch (error) {
      throw mapAdcomboPublicError(error);
    }
  });

  router.post("/adcombo/orders/:id/update", limiters.publicOrder, async (req, res) => {
    const input = adcomboOrderUpdateSchema.parse(req.body);
    const order = await database.db
      .selectFrom("adcombo_orders")
      .selectAll()
      .where("id", "=", req.params.id)
      .where("funnel_id", "=", input.funnelId)
      .executeTakeFirst();
    if (!order || !order.adcombo_order_id) throw new NotFoundError("Pedido");
    const context = await getAdcomboPublicContext(database, config, order.funnel_id);
    if (context.funnel.workspace_id !== order.workspace_id) throw new NotFoundError("Pedido");
    try {
      await updateAdcomboOrder(config, context.apiKey, order.adcombo_order_id, {
        email: input.email,
        address: input.address,
        cc: input.cc,
      });
    } catch (error) {
      throw mapAdcomboPublicError(error);
    }
    const requestPayload = {
      ...((order.request_payload as Record<string, unknown> | null) ?? {}),
      ...(input.email ? { email: input.email } : {}),
      ...(input.address ? { address: input.address } : {}),
    };
    await database.db
      .updateTable("adcombo_orders")
      .set({
        request_payload: requestPayload,
        updated_at: new Date(),
      })
      .where("id", "=", order.id)
      .execute();
    await audit(database, {
      workspaceId: order.workspace_id,
      action: "adcombo.order_updated",
      resourceType: "funnel",
      resourceId: order.funnel_id,
      requestId: req.id,
      outcome: "allowed",
      metadata: { internalOrderId: order.id, adcomboOrderId: order.adcombo_order_id },
    });
    res.json({ ok: true });
  });

  return router;
}
