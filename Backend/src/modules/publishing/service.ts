import { createHash } from "node:crypto";
import { promises as dns } from "node:dns";
import { domainToASCII } from "node:url";
import type { AppDatabase } from "../../db/index.js";
import type { Config } from "../../config.js";
import type { Logger } from "../../logger.js";
import { AppError, ConflictError, ValidationError } from "../../errors.js";
import { renderFreeformDocument } from "../ai/freeform.js";
import type {
  CertificateValidationRecord,
  PublishedFile,
  PublishedFileRef,
  PublishingProvider,
  SiteManifest,
  TenantState,
} from "./provider.js";
import {
  blockPageCss,
  blockRuntimeJs,
  injectDocumentMeta,
  metaPixelSnippet,
  renderBlockPage,
  renderNotFoundPage,
} from "./render.js";

export interface PublishContext {
  database: AppDatabase;
  config: Config;
  logger: Logger;
  publisher: PublishingProvider;
}

export type PublicationTarget = SiteManifest & {
  kind: "platform" | "domain";
  siteId: string;
  host: string;
  tenantId: string | null;
  domainId?: string | null;
};

export interface PublicationManifest {
  version: 1;
  targets: PublicationTarget[];
}

const RESERVED_SLUGS = new Set([
  "www",
  "app",
  "api",
  "admin",
  "mail",
  "ftp",
  "ns1",
  "ns2",
  "cname",
  "autodiscover",
  "smtp",
  "imap",
  "pop",
  "webmail",
  "status",
  "docs",
  "help",
  "support",
  "assets",
  "static",
  "cdn",
]);

export function isReservedPlatformSlug(slug: string) {
  return RESERVED_SLUGS.has(slug.toLowerCase());
}

export function isReservedHostname(hostname: string, config: Config) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  const roots = [
    config.CLOUDFRONT_PLATFORM_DOMAIN,
    config.PLATFORM_DOMAIN,
    "levertools.com",
    // Se conserva el dominio mal escrito como reservado para bloquear intentos de suplantación.
    "levartools.com",
  ].map((value) => value.toLowerCase().replace(/\.$/, ""));
  return roots.some((root) => host === root || host.endsWith(`.${root}`));
}

export function normalizeCustomDomain(raw: unknown, config: Config) {
  let value = String(raw ?? "").trim().toLowerCase();
  if (!value) throw new ValidationError("Escribe un dominio.");
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  value = value.split(/[/?#]/, 1)[0] ?? "";
  value = value.replace(/:\d+$/, "").replace(/\.+$/, "");
  const ascii = value ? domainToASCII(value) : "";
  if (!ascii) throw new ValidationError("El dominio no es válido.");
  const labelPattern = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
  const labels = ascii.split(".");
  if (!labels.length || labels.length > 127 || labels.some((label) => !labelPattern.test(label))) {
    throw new ValidationError("El dominio no es válido.");
  }
  let apexHostname: string;
  let hostname: string;
  if (labels.length === 2) {
    apexHostname = ascii;
    hostname = `www.${ascii}`;
  } else if (labels.length === 3 && labels[0] === "www") {
    apexHostname = labels.slice(1).join(".");
    hostname = ascii;
  } else {
    throw new ValidationError(
      "Por ahora solo se admiten dominios raíz (midominio.com) o www.midominio.com.",
    );
  }
  if (hostname.length > 253 || isReservedHostname(hostname, config) || isReservedHostname(apexHostname, config)) {
    throw new ValidationError("No puedes conectar un dominio de la plataforma.");
  }
  return { hostname, apexHostname };
}

export function normalizePlatformLabel(raw: unknown, config: Config) {
  let value = String(raw ?? "").trim().toLowerCase().replace(/\.+$/, "");
  if (!value) throw new ValidationError("Escribe un subdominio.");
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  value = value.split(/[/?#]/, 1)[0] ?? "";
  value = value.replace(/:\d+$/, "");
  const platformDomain = config.CLOUDFRONT_PLATFORM_DOMAIN.toLowerCase();
  const suffix = `.${platformDomain}`;
  if (value.endsWith(suffix)) value = value.slice(0, -suffix.length);
  if (!value || value.includes(".")) {
    throw new ValidationError(
      "Escribe solo el nombre del subdominio, por ejemplo promo (sin puntos).",
    );
  }
  if (value.length < 2 || value.length > 63 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)) {
    throw new ValidationError(
      "El subdominio debe tener entre 2 y 63 caracteres, en minúsculas, números y guiones internos.",
    );
  }
  if (isReservedPlatformSlug(value)) {
    throw new ValidationError("Ese subdominio está reservado por la plataforma.");
  }
  return { label: value, hostname: `${value}.${platformDomain}` };
}

export function platformSubdomainTenantName(domainId: string) {
  return `lt-sub-${domainId}`;
}

export function siteIdForFunnel(funnelId: string) {
  return `site_fun_${funnelId.replaceAll("-", "")}`;
}

export function siteIdForDomain(domainId: string) {
  return `site_dom_${domainId.replaceAll("-", "")}`;
}

export function platformHostname(slug: string, config: Config) {
  return `${slug}.${config.CLOUDFRONT_PLATFORM_DOMAIN}`;
}

export function parsePublicationManifest(value: unknown): PublicationManifest {
  if (value && typeof value === "object") {
    const targets = (value as { targets?: unknown }).targets;
    if (Array.isArray(targets)) {
      return { version: 1, targets: targets as PublicationTarget[] };
    }
  }
  return { version: 1, targets: [] };
}

function contentHash(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

function errorPageFiles(): PublishedFile[] {
  const body = renderNotFoundPage();
  const options = {
    key: "404.html",
    body,
    contentType: "text/html; charset=utf-8",
    cacheControl: "public, max-age=60",
  } as const;
  return [
    { bucket: "funnels", ...options },
    { bucket: "assets", ...options },
  ];
}

export async function ensureSiteErrorPages(ctx: PublishContext, siteId: string) {
  try {
    await ctx.publisher.putFiles(siteId, errorPageFiles());
  } catch (error) {
    ctx.logger.warn(
      { siteId, err: String(error).slice(0, 300) },
      "Failed to upload custom error pages",
    );
  }
}

function rewriteStepLinks(html: string, stepUrls: string[], firstUrl: string) {
  let output = html;
  output = output.replace(
    /\b(href|action|data-lt-href)=(["'])\?step=(\d+)\2/gi,
    (match, attr: string, quote: string, number: string) => {
      const url = stepUrls[Number(number) - 1];
      return url ? `${attr}=${quote}${url}${quote}` : match;
    },
  );
  if (firstUrl !== "/") {
    output = output.replace(
      /\b(href)=(["'])\/\2/gi,
      (_match, attr: string, quote: string) => `${attr}=${quote}${firstUrl}${quote}`,
    );
  }
  return output;
}

function buildSite(input: {
  host: string;
  funnelId: string;
  funnelName: string;
  metaPixelId: string | null;
  steps: any[];
  config: Config;
}): { files: PublishedFile[]; htmlPaths: string[]; fileRefs: PublishedFileRef[] } {
  const pixelSnippet = metaPixelSnippet(input.metaPixelId);
  const cssName = `app.${contentHash(blockPageCss)}.css`;
  const jsName = `runtime.${contentHash(blockRuntimeJs)}.js`;
  const cssPath = `/assets/${cssName}`;
  const jsPath = `/assets/${jsName}`;
  const hasBlocks = input.steps.some((step) => step?.renderMode !== "freeform");
  const files: PublishedFile[] = [];
  const fileRefs: PublishedFileRef[] = [];
  const htmlPaths: string[] = [];

  if (hasBlocks) {
    files.push(
      {
        bucket: "assets",
        key: `assets/${cssName}`,
        body: blockPageCss,
        contentType: "text/css; charset=utf-8",
        cacheControl: "public, max-age=31536000, immutable",
      },
      {
        bucket: "assets",
        key: `assets/${jsName}`,
        body: blockRuntimeJs,
        contentType: "application/javascript; charset=utf-8",
        cacheControl: "public, max-age=31536000, immutable",
      },
    );
    fileRefs.push(
      { bucket: "assets", key: `assets/${cssName}` },
      { bucket: "assets", key: `assets/${jsName}` },
    );
  }

  const steps = input.steps.length
    ? input.steps
    : [{ id: "", name: input.funnelName, slug: "inicio", isRoot: true, renderMode: "blocks", blocks: [] }];
  const slugs = steps.map((step, index) => String(step?.slug || `step-${index + 1}`));
  const stepUrls = steps.map((step, index) =>
    step?.isRoot ? "/" : `/${slugs[index]}/`,
  );
  const firstUrl = stepUrls[0] ?? "/";

  steps.forEach((step, index) => {
    const slug = slugs[index]!;
    const isRoot = Boolean(step?.isRoot);
    const key = isRoot ? "index.html" : `${slug}/index.html`;
    const canonicalUrl = isRoot
      ? `https://${input.host}/`
      : `https://${input.host}/${slug}/`;
    const nextStepUrl = index + 1 < steps.length ? stepUrls[index + 1] : undefined;
    let html: string;
    if (step?.renderMode === "freeform" && step.freeform) {
      const document = renderFreeformDocument(
        step.freeform as any,
        (step.freeform.patches ?? step.artifactPatches ?? []) as any,
        {
          funnelId: input.funnelId,
          stepId: step.id ?? null,
          adcomboEndpoint: `${input.config.PUBLIC_API_URL}/api/public/adcombo/orders`,
          ...(nextStepUrl ? { nextStepUrl } : {}),
        },
      );
      html = injectDocumentMeta(document, { canonicalUrl, pixelSnippet });
    } else {
      const description = Array.isArray(step?.blocks)
        ? String(
            (step.blocks as Array<{ type?: string; props?: { subtitle?: unknown } }>).find(
              (block) => block.type === "hero",
            )?.props?.subtitle ?? "",
          )
        : "";
      html = renderBlockPage({
        title: step?.name ? `${input.funnelName} - ${step.name}` : input.funnelName,
        description,
        funnelId: input.funnelId,
        stepId: String(step?.id ?? ""),
        blocks: step?.blocks ?? [],
        canonicalUrl,
        apiBaseUrl: input.config.PUBLIC_API_URL,
        cssPath,
        jsPath,
        pixelSnippet,
      });
    }
    html = rewriteStepLinks(html, stepUrls, firstUrl);
    files.push({
      bucket: "funnels",
      key,
      body: html,
      contentType: "text/html; charset=utf-8",
      cacheControl: "public, max-age=60",
    });
    fileRefs.push({ bucket: "funnels", key });
    if (isRoot) htmlPaths.push("/", "/index.html");
    else htmlPaths.push(`/${slug}`, `/${slug}/`, `/${slug}/index.html`);
  });

  return { files, htmlPaths: [...new Set(htmlPaths)], fileRefs };
}

export function mapPublishingError(error: unknown, action: string, logger: Logger): AppError {
  if (error instanceof AppError) return error;
  const source = error as {
    name?: string;
    message?: string;
    $metadata?: { httpStatusCode?: number };
  };
  const status = source?.$metadata?.httpStatusCode;
  logger.error(
    {
      action,
      awsError: source?.name,
      httpStatus: status,
      message: String(source?.message ?? error).slice(0, 500),
    },
    "publishing AWS operation failed",
  );
  const name = source?.name ?? "";
  if (name === "CNAMEAlreadyExists" || status === 409) {
    return new AppError(
      409,
      "domain_conflict",
      "El dominio ya está asociado a otro recurso de CloudFront (otra distribución o cuenta). Si el conflicto es solo con el apex, puedes usar el dominio sin redirección apex y configurar forwarding en tu registrador.",
    );
  }
  if (name === "InvalidArgument" || name === "ValidationException" || status === 400) {
    return new AppError(
      422,
      "domain_provisioning_failed",
      "CloudFront rechazó la configuración del dominio. Revisa los registros DNS e intenta de nuevo.",
    );
  }
  if (name === "AccessDenied" || name === "AccessDeniedException" || status === 403) {
    return new AppError(
      503,
      "publishing_unavailable",
      "El servicio de publicación no tiene permisos suficientes en AWS.",
    );
  }
  if (status === 429 || name === "TooManyRequestsException") {
    return new AppError(
      503,
      "publishing_unavailable",
      "CloudFront está recibiendo demasiadas solicitudes. Intenta de nuevo en unos minutos.",
    );
  }
  return new AppError(
    502,
    "publishing_failed",
    "No pudimos completar la publicación en AWS. Intenta de nuevo.",
  );
}

function obsoleteHtmlFiles(oldTarget: PublicationTarget, newRefs: PublishedFileRef[]) {
  const current = new Set(newRefs.map((file) => `${file.bucket}:${file.key}`));
  return oldTarget.files.filter(
    (file) => !current.has(`${file.bucket}:${file.key}`) && file.key.endsWith(".html"),
  );
}

async function uploadTarget(ctx: PublishContext, input: {
  siteId: string;
  host: string;
  funnelId: string;
  funnelName: string;
  metaPixelId: string | null;
  steps: any[];
  tenantId: string | null;
  previous: PublicationTarget | undefined;
  domain?: { id: string; hostname: string } | null;
  kind: "platform" | "domain";
}): Promise<PublicationTarget> {
  const { config, publisher, logger } = ctx;
  try {
    const built = buildSite({
      host: input.host,
      funnelId: input.funnelId,
      funnelName: input.funnelName,
      metaPixelId: input.metaPixelId,
      steps: input.steps,
      config,
    });
    await publisher.putFiles(input.siteId, [...built.files, ...errorPageFiles()]);

    const oldHtmlPaths = input.previous?.htmlPaths ?? [];
    const invalidatePaths = [...new Set([...oldHtmlPaths, ...built.htmlPaths])];
    if (input.tenantId && input.previous) {
      await publisher.invalidateTenant(input.tenantId, invalidatePaths);
    }
    if (input.previous) {
      const obsolete = obsoleteHtmlFiles(input.previous, built.fileRefs);
      if (obsolete.length) await publisher.deleteKeys(input.siteId, obsolete);
    }
    return {
      kind: input.kind,
      siteId: input.siteId,
      host: input.host,
      tenantId: input.tenantId,
      domainId: input.domain?.id ?? null,
      files: built.fileRefs,
      htmlPaths: built.htmlPaths,
    };
  } catch (error) {
    logger.error({ action: "uploadTarget", siteId: input.siteId, host: input.host }, "upload failed");
    throw mapPublishingError(error, "uploadTarget", logger);
  }
}

export function publicUrlForFunnel(
  funnel: any,
  customDomain: any | null,
  config: Config,
  firstStepSlug?: string | null,
  hasRootStep?: boolean,
) {
  if (customDomain?.hostname) {
    return hasRootStep
      ? `https://${customDomain.hostname}/`
      : `https://${customDomain.hostname}/${firstStepSlug || funnel.slug}/`;
  }
  const host = platformHostname(funnel.slug, config);
  return hasRootStep
    ? `https://${host}`
    : `https://${host}/${firstStepSlug || funnel.slug}/`;
}

function funnelBucketFiles(target: PublicationTarget) {
  return target.files.filter((file) => file.bucket === "funnels");
}

export async function publishFunnelSite(
  ctx: PublishContext,
  input: {
    funnel: any;
    snapshot: any;
    oldManifest: PublicationManifest;
    customDomain: any | null;
  },
): Promise<{ manifest: PublicationManifest; publicUrl: string; platformTenantId: string }> {
  const { config, publisher, logger } = ctx;
  const funnel = input.funnel;
  const platformHost = platformHostname(funnel.slug, config);
  const oldPlatform = input.oldManifest.targets.find((target) => target.siteId === funnel.site_id);
  const tenantName = funnel.cf_tenant_name ?? `lt-fun-${funnel.id}`;
  let platformTenant: TenantState;
  try {
    platformTenant = await publisher.ensurePlatformTenant({
      name: tenantName,
      hostname: platformHost,
      siteId: funnel.site_id,
      existingId: funnel.cf_tenant_id ?? null,
    });
  } catch (error) {
    throw mapPublishingError(error, "ensurePlatformTenant", logger);
  }

  // Guardar el tenant en cuanto existe para que un reintento no intente crear otro con el mismo nombre.
  await ctx.database.db
    .updateTable("funnels")
    .set({ cf_tenant_id: platformTenant.id, cf_tenant_name: tenantName })
    .where("id", "=", funnel.id)
    .execute();

  const snapshotFunnel = input.snapshot?.funnel ?? {};
  const metaPixelId =
    (typeof snapshotFunnel.metaPixelId === "string" &&
    /^[0-9]{5,30}$/.test(snapshotFunnel.metaPixelId)
      ? snapshotFunnel.metaPixelId
      : null) ??
    (typeof funnel.meta_pixel_id === "string" && /^[0-9]{5,30}$/.test(funnel.meta_pixel_id)
      ? funnel.meta_pixel_id
      : null);
  const steps = Array.isArray(input.snapshot?.steps) ? input.snapshot.steps : [];

  const platformTarget = await uploadTarget(ctx, {
    siteId: funnel.site_id,
    host: platformHost,
    funnelId: funnel.id,
    funnelName: funnel.name,
    metaPixelId,
    steps,
    tenantId: platformTenant.id,
    previous: oldPlatform,
    kind: "platform",
  });

  const targets: PublicationTarget[] = [platformTarget];
  if (input.customDomain) {
    const domain = input.customDomain;
    let domainTenant: TenantState | null;
    try {
      if (domain.domain_type === "platform") {
        domainTenant = await publisher.ensurePlatformTenant({
          name: platformSubdomainTenantName(domain.id),
          hostname: domain.hostname,
          siteId: domain.site_id,
          existingId: domain.cf_tenant_id ?? null,
        });
      } else if (domain.cf_tenant_id) {
        domainTenant = await publisher.waitForTenantDeployed(domain.cf_tenant_id, 30_000);
      } else {
        domainTenant = await publisher.ensureCustomDomainTenant({
          name: `lt-dom-${domain.id}`,
          domains:
            domain.redirect_apex && domain.apex_hostname && domain.apex_hostname !== domain.hostname
              ? [domain.hostname, domain.apex_hostname]
              : [domain.hostname],
          siteId: domain.site_id,
          existingId: null,
        });
      }
    } catch (error) {
      throw mapPublishingError(error, "ensureCustomDomainTenant", logger);
    }
    if (!domain.cf_tenant_id) {
      await ctx.database.db
        .updateTable("domains")
        .set({ cf_tenant_id: domainTenant.id })
        .where("id", "=", domain.id)
        .execute();
    }
    const oldDomainTarget = input.oldManifest.targets.find(
      (target) => target.siteId === domain.site_id,
    );
    const domainTarget = await uploadTarget(ctx, {
      siteId: domain.site_id,
      host: domain.hostname,
      funnelId: funnel.id,
      funnelName: funnel.name,
      metaPixelId,
      steps,
      tenantId: domainTenant.id,
      previous: oldDomainTarget,
      domain: { id: domain.id, hostname: domain.hostname },
      kind: "domain",
    });
    targets.push(domainTarget);
  }

  const activeSiteIds = new Set(targets.map((target) => target.siteId));
  for (const oldTarget of input.oldManifest.targets) {
    if (activeSiteIds.has(oldTarget.siteId)) continue;
    if (oldTarget.kind === "platform") continue;
    try {
      // Un dominio compartido puede tener otros funnels: solo se borran los HTML de este funnel.
      const files = funnelBucketFiles(oldTarget);
      if (files.length) await publisher.deleteKeys(oldTarget.siteId, files);
      if (oldTarget.tenantId && oldTarget.htmlPaths.length) {
        await publisher.invalidateTenant(oldTarget.tenantId, oldTarget.htmlPaths);
      }
    } catch (error) {
      logger.warn(
        { siteId: oldTarget.siteId, err: String(error).slice(0, 300) },
        "Failed to clean previous publication target",
      );
    }
  }

  const firstStepSlug = steps[0]?.slug || funnel.slug;
  const hasRootStep = steps.some((step: any) => Boolean(step?.isRoot));
  return {
    manifest: { version: 1, targets },
    publicUrl: publicUrlForFunnel(
      funnel,
      input.customDomain,
      config,
      firstStepSlug,
      hasRootStep,
    ),
    platformTenantId: platformTenant.id,
  };
}

export async function cleanupFunnelPublication(
  ctx: PublishContext,
  funnel: any,
  manifest: PublicationManifest,
) {
  const { publisher, logger, config } = ctx;
  if (funnel.cf_tenant_id) {
    try {
      await publisher.deleteTenant(funnel.cf_tenant_id);
    } catch (error) {
      throw mapPublishingError(error, "deleteFunnelPlatformTenant", logger);
    }
  }
  try {
    await publisher.deleteSite(funnel.site_id);
  } catch (error) {
    logger.warn(
      { siteId: funnel.site_id, err: String(error).slice(0, 300) },
      "Failed to delete funnel site files",
    );
  }
  for (const target of manifest.targets) {
    if (target.kind !== "domain") continue;
    try {
      // Dominio compartido: borrar solo los archivos de este funnel, nunca el sitio completo.
      const files = funnelBucketFiles(target);
      if (files.length) await publisher.deleteKeys(target.siteId, files);
      if (target.tenantId) {
        await publisher.invalidateTenant(
          target.tenantId,
          target.htmlPaths.length ? target.htmlPaths : ["/*"],
        );
      }
    } catch (error) {
      logger.warn(
        { siteId: target.siteId, err: String(error).slice(0, 300) },
        "Failed to clean domain target for deleted funnel",
      );
    }
  }
  void config;
}

export async function cleanupDomainPublication(ctx: PublishContext, domain: any) {
  const { publisher, logger } = ctx;
  if (domain.cf_tenant_id) {
    try {
      await publisher.deleteTenant(domain.cf_tenant_id);
    } catch (error) {
      throw mapPublishingError(error, "deleteDomainTenant", logger);
    }
  }
  try {
    await publisher.deleteSite(domain.site_id);
  } catch (error) {
    logger.warn(
      { siteId: domain.site_id, err: String(error).slice(0, 300) },
      "Failed to delete domain site files",
    );
  }
  if (domain.acm_certificate_arn) {
    try {
      await publisher.deleteCertificate(domain.acm_certificate_arn);
    } catch (error) {
      logger.warn(
        { certificateArn: domain.acm_certificate_arn, err: String(error).slice(0, 300) },
        "Failed to delete ACM certificate",
      );
    }
  }
}

export interface DomainDnsRecord {
  type: string;
  /** Nombre relativo a la zona DNS (valor para el campo Host/Nombre del proveedor). */
  name: string;
  /** Nombre absoluto (FQDN) para paneles que exigen el nombre completo. */
  fqdn: string;
  value: string;
  ttl?: number;
  note?: string;
}

export function domainDnsRecords(
  config: Config,
  input: {
    hostname: string;
    apexHostname: string;
    redirectApex: boolean;
    token: string;
  },
): DomainDnsRecord[] {
  const endpoint = config.CLOUDFRONT_ROUTING_ENDPOINT;
  const apex = input.apexHostname;
  const records: DomainDnsRecord[] = [
    {
      type: "CNAME",
      name: "www",
      fqdn: input.hostname,
      value: endpoint,
      ttl: 300,
      note: "Host relativo: www (el proveedor añade el dominio). En Cloudflare debe quedar DNS-only (sin proxy naranja).",
    },
  ];
  if (input.redirectApex && apex && apex !== input.hostname) {
    records.push(
      {
        type: "ALIAS",
        name: "@",
        fqdn: apex,
        value: endpoint,
        ttl: 300,
        note: "Host relativo: @. Usa ALIAS/ANAME/CNAME flattening en el apex; si tu proveedor no lo soporta, configura forwarding a www y desactiva la redirección apex.",
      },
      {
        type: "TXT",
        name: "_cf-challenge",
        fqdn: `_cf-challenge.${apex}`,
        value: endpoint,
        ttl: 300,
        note: `Host relativo: _cf-challenge (no escribas ${apex} si tu panel ya lo añade). Requerido por CloudFront para validar un apex configurado con ALIAS.`,
      },
    );
  }
  records.push({
    type: "TXT",
    name: "_levertools",
    fqdn: `_levertools.${apex}`,
    value: `lt-verify=${input.token}`,
    ttl: 300,
    note: `Host relativo: _levertools (no escribas ${apex} si tu panel ya lo añade). Demuestra el control del dominio ante Levertools.`,
  });
  return records;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("dns timeout")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

type DohRecordType = "A" | "AAAA" | "CNAME" | "TXT";
const DOH_TYPE_CODES: Record<DohRecordType, number> = { A: 1, CNAME: 5, TXT: 16, AAAA: 28 };
const DOH_ENDPOINTS = ["https://cloudflare-dns.com/dns-query", "https://dns.google/resolve"];

interface DohAnswer {
  type?: number;
  data?: string;
}

interface DohResponse {
  Status?: number;
  Answer?: DohAnswer[];
}

// Resuelve vía DNS-over-HTTPS para no depender de la caché negativa del resolver local/ISP.
// Devuelve null si todos los endpoints DoH fallan (para intentar el resolver del sistema).
async function resolveDoh(name: string, type: DohRecordType): Promise<string[] | null> {
  let reachable = false;
  for (const endpoint of DOH_ENDPOINTS) {
    try {
      const query = new URLSearchParams({
        name,
        type: type.toUpperCase(),
      }).toString();
      const response = await fetch(`${endpoint}?${query}`, {
        headers: { accept: "application/dns-json" },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) continue;
      const json = (await response.json()) as DohResponse;
      if (typeof json.Status !== "number") continue;
      reachable = true;
      if (json.Status === 3) return []; // NXDOMAIN autoritativo
      if (json.Status !== 0) continue;
      const wanted = DOH_TYPE_CODES[type];
      const answers = Array.isArray(json.Answer) ? json.Answer : [];
      return answers
        .filter((answer) => answer.type === wanted && typeof answer.data === "string")
        .map((answer) => String(answer.data));
    } catch {
      // Probar siguiente endpoint DoH.
    }
  }
  return reachable ? [] : null;
}

function parseTxtData(data: string) {
  const chunks = [...data.matchAll(/"((?:\\.|[^"\\])*)"/g)].map((match) =>
    match[1]!.replace(/\\(["\\])/g, "$1"),
  );
  if (chunks.length) return chunks.join("");
  return data.replace(/^"|"$/g, "");
}

async function txtValues(name: string) {
  const doh = await resolveDoh(name, "TXT");
  if (doh !== null) return doh.map(parseTxtData).join(" ");
  try {
    const records = await withTimeout(dns.resolveTxt(name), 5000);
    return records.map((parts) => parts.join("")).join(" ");
  } catch {
    return "";
  }
}

async function cnameValues(name: string) {
  const doh = await resolveDoh(name, "CNAME");
  if (doh !== null) {
    return doh.map((value) => value.replace(/\.$/, "").toLowerCase());
  }
  try {
    const records = await withTimeout(dns.resolveCname(name), 5000);
    return records.map((value) => value.replace(/\.$/, "").toLowerCase());
  } catch {
    return [];
  }
}

async function addressValues(name: string) {
  const [a4, a6] = await Promise.all([resolveDoh(name, "A"), resolveDoh(name, "AAAA")]);
  if (a4 !== null || a6 !== null) return [...(a4 ?? []), ...(a6 ?? [])];
  const fallback4 = await withTimeout(dns.resolve4(name), 5000).catch(() => [] as string[]);
  const fallback6 = await withTimeout(dns.resolve6(name), 5000).catch(() => [] as string[]);
  return [...fallback4, ...fallback6];
}

export async function verifyDomainDns(
  config: Config,
  domain: { hostname: string; apex_hostname?: string | null; verification_token: string; redirect_apex?: boolean | null },
): Promise<{ ok: boolean; code?: string; message?: string }> {
  if (config.DOMAIN_VERIFICATION_MODE === "mock") return { ok: true };
  const apex = domain.apex_hostname ?? domain.hostname.replace(/^www\./, "");
  const txt = [
    ...(await txtValues(`_levertools.${apex}`)),
    // Compatibilidad temporal con dominios ya verificados antes de corregir la marca.
    ...(await txtValues(`_levartools.${apex}`)),
  ];
  if (!txt.includes(`lt-verify=${domain.verification_token}`)) {
    return {
      ok: false,
      code: "dns_not_found",
      message: `No encontramos el registro TXT _levertools.${apex} con el valor de verificación. Revisa que el campo Host sea solo "_levertools" (sin repetir el dominio).`,
    };
  }
  const cnames = await cnameValues(domain.hostname);
  if (!cnames.includes(config.CLOUDFRONT_ROUTING_ENDPOINT.toLowerCase())) {
    return {
      ok: false,
      code: "dns_not_found",
      message: `El CNAME de ${domain.hostname} debe apuntar a ${config.CLOUDFRONT_ROUTING_ENDPOINT} (DNS-only).`,
    };
  }
  if (domain.redirect_apex !== false && apex !== domain.hostname) {
    const challenge = await txtValues(`_cf-challenge.${apex}`);
    if (!challenge.toLowerCase().includes(config.CLOUDFRONT_ROUTING_ENDPOINT.toLowerCase())) {
      return {
        ok: false,
        code: "dns_not_found",
        message: `Falta el TXT _cf-challenge.${apex} con valor ${config.CLOUDFRONT_ROUTING_ENDPOINT} para validar el apex. Revisa que el campo Host sea solo "_cf-challenge" (sin repetir el dominio).`,
      };
    }
    const apexAddresses = await addressValues(apex);
    if (!apexAddresses.length) {
      return {
        ok: false,
        code: "dns_not_found",
        message: `El apex ${apex} aún no resuelve. Configura el ALIAS/ANAME hacia ${config.CLOUDFRONT_ROUTING_ENDPOINT}.`,
      };
    }
  }
  return { ok: true };
}

export function customDomainTenantName(domainId: string) {
  return `lt-dom-${domainId}`;
}

export async function provisionPlatformDomainTenant(
  ctx: PublishContext,
  domain: any,
): Promise<{
  tenant: TenantState | null;
  state: TenantState | null;
  record: {
    cf_tenant_id: string | null;
    status: string;
    error_code: string | null;
    error_message: string | null;
    verified_at: Date | null;
  };
}> {
  const { publisher, logger } = ctx;
  let tenant: TenantState;
  try {
    tenant = await publisher.ensurePlatformTenant({
      name: platformSubdomainTenantName(domain.id),
      hostname: domain.hostname,
      siteId: domain.site_id,
      existingId: domain.cf_tenant_id ?? null,
    });
  } catch (error) {
    const mapped = mapPublishingError(error, "provisionPlatformDomainTenant", logger);
    if (mapped.code === "publishing_timeout") {
      return {
        tenant: null,
        state: null,
        record: {
          cf_tenant_id: domain.cf_tenant_id ?? null,
          status: "verifying",
          error_code: "tenant_provisioning",
          error_message:
            "CloudFront está desplegando el subdominio. Pulsa Actualizar estado en unos minutos.",
          verified_at: null,
        },
      };
    }
    return {
      tenant: null,
      state: null,
      record: {
        cf_tenant_id: domain.cf_tenant_id ?? null,
        status: "error",
        error_code: mapped.code,
        error_message: mapped.message,
        verified_at: null,
      },
    };
  }

  let state: TenantState;
  try {
    state = await publisher.waitForTenantDeployed(tenant.id, 15_000);
  } catch (error) {
    if (error instanceof AppError && error.code === "publishing_timeout") {
      state = (await publisher.getTenant(tenant.id)) ?? tenant;
    } else {
      const mapped = mapPublishingError(error, "waitPlatformDomainTenant", logger);
      return {
        tenant,
        state: tenant,
        record: {
          cf_tenant_id: tenant.id,
          status: "verifying",
          error_code: "tenant_provisioning",
          error_message: mapped.message,
          verified_at: null,
        },
      };
    }
  }

  if (state.status === "Deployed" && state.enabled) {
    return {
      tenant,
      state,
      record: {
        cf_tenant_id: tenant.id,
        status: "active",
        error_code: null,
        error_message: null,
        verified_at: new Date(),
      },
    };
  }
  return {
    tenant,
    state,
    record: {
      cf_tenant_id: tenant.id,
      status: "verifying",
      error_code: "tenant_provisioning",
      error_message:
        "CloudFront está desplegando el subdominio. Pulsa Actualizar estado en unos minutos.",
      verified_at: null,
    },
  };
}

export async function ensurePlatformSubdomainAvailable(
  database: AppDatabase,
  hostname: string,
  label: string,
) {
  const existing = await database.db
    .selectFrom("domains")
    .select("id")
    .where("hostname", "=", hostname)
    .where("deleted_at", "is", null)
    .executeTakeFirst();
  if (existing) throw new ConflictError("El subdominio ya está creado", "domain_exists");
  const funnel = await database.db
    .selectFrom("funnels")
    .select(["id", "name"])
    .where("slug", "=", label)
    .where("deleted_at", "is", null)
    .executeTakeFirst();
  if (funnel) {
    throw new ConflictError(
      `Ese subdominio está reservado por el funnel "${funnel.name}"`,
      "subdomain_in_use",
    );
  }
}

export async function provisionCustomDomainTenant(
  ctx: PublishContext,
  domain: any,
): Promise<{
  tenant: TenantState | null;
  state: TenantState | null;
  record: {
    cf_tenant_id: string | null;
    status: string;
    error_code: string | null;
    error_message: string | null;
    verified_at: Date | null;
    redirect_apex?: boolean;
    acm_certificate_arn?: string | null;
    acm_validation?: CertificateValidationRecord[];
  };
}> {
  const { publisher, logger } = ctx;
  let domains =
    domain.redirect_apex !== false && domain.apex_hostname && domain.apex_hostname !== domain.hostname
      ? [domain.hostname, domain.apex_hostname]
      : [domain.hostname];
  let apexFallback = false;
  let tenant: TenantState | null = null;
  let failure: unknown = null;

  // 1) Asegurar el tenant (sin certificado todavía) para detectar conflictos de CNAME/apex.
  try {
    tenant = await publisher.ensureCustomDomainTenant({
      name: customDomainTenantName(domain.id),
      domains,
      siteId: domain.site_id,
      existingId: domain.cf_tenant_id ?? null,
      certificateArn: null,
    });
  } catch (error) {
    const awsName = (error as { name?: string })?.name ?? "";
    if (awsName === "CNAMEAlreadyExists" && domains.length > 1) {
      try {
        tenant = await publisher.ensureCustomDomainTenant({
          name: customDomainTenantName(domain.id),
          domains: [domain.hostname],
          siteId: domain.site_id,
          existingId: domain.cf_tenant_id ?? null,
          certificateArn: null,
        });
        domains = [domain.hostname];
        apexFallback = true;
        logger.warn(
          {
            domainId: domain.id,
            hostname: domain.hostname,
            apex: domain.apex_hostname,
          },
          "Apex domain already associated with another CloudFront resource; provisioned www-only tenant",
        );
      } catch (fallbackError) {
        failure = fallbackError;
      }
    } else {
      failure = error;
    }
  }

  if (failure || !tenant) {
    const error = failure ?? new Error("CloudFront tenant missing");
    const mapped = mapPublishingError(error, "provisionCustomDomainTenant", logger);
    const awsName = (error as { name?: string })?.name ?? "";
    const rejected = awsName === "InvalidArgument" || awsName === "ValidationException";
    return {
      tenant: null,
      state: null,
      record: {
        cf_tenant_id: domain.cf_tenant_id ?? null,
        status: "error",
        error_code: rejected ? "dns_not_found" : mapped.code,
        error_message: rejected
          ? "CloudFront no pudo verificar los registros DNS del dominio. Revisa el CNAME de www, el ALIAS del apex y el TXT _cf-challenge; si tu proveedor no permite ALIAS en el apex, desactiva la redirección apex y usa forwarding."
          : mapped.message,
        verified_at: null,
      },
    };
  }

  const redirectPatch = apexFallback ? { redirect_apex: false } : {};

  // 2) Certificado ACM propio en us-east-1 (DNS validation). Más fiable que el certificado gestionado del tenant.
  let certificateArn: string | null = domain.acm_certificate_arn ?? null;
  let validationRecords: CertificateValidationRecord[] = Array.isArray(domain.acm_validation)
    ? (domain.acm_validation as CertificateValidationRecord[])
    : [];
  let certificateStatus = "PENDING_VALIDATION";
  let certificateFailure: unknown = null;
  try {
    if (!certificateArn) {
      const requested = await publisher.requestCertificate({
        domains,
        idempotencyToken: String(domain.id).replaceAll("-", "").slice(0, 32),
      });
      certificateArn = requested.arn;
      certificateStatus = requested.status;
      validationRecords = requested.validationRecords;
    } else {
      const described = await publisher.describeCertificate(certificateArn);
      certificateStatus = described.status;
      if (described.validationRecords.length) validationRecords = described.validationRecords;
    }
  } catch (error) {
    certificateFailure = error;
  }

  const baseRecord = {
    cf_tenant_id: tenant.id,
    acm_certificate_arn: certificateArn ?? null,
    acm_validation: validationRecords,
    ...redirectPatch,
  };

  if (certificateFailure || !certificateArn) {
    const mapped = mapPublishingError(
      certificateFailure ?? new Error("Certificate missing"),
      "requestCustomDomainCertificate",
      logger,
    );
    return {
      tenant,
      state: null,
      record: {
        ...baseRecord,
        status: "error",
        error_code: mapped.code,
        error_message: mapped.message,
        verified_at: null,
      },
    };
  }

  if (certificateStatus !== "ISSUED") {
    return {
      tenant,
      state: null,
      record: {
        ...baseRecord,
        status: "verifying",
        error_code: "certificate_pending",
        error_message:
          "Añade el registro CNAME de validación de ACM que aparece en la tabla DNS y vuelve a verificar. La emisión del certificado puede tardar unos minutos.",
        verified_at: null,
      },
    };
  }

  // 3) Adjuntar el certificado emitido al tenant y esperar despliegue.
  try {
    await publisher.ensureCustomDomainTenant({
      name: customDomainTenantName(domain.id),
      domains,
      siteId: domain.site_id,
      existingId: tenant.id,
      certificateArn,
    });
  } catch (error) {
    const mapped = mapPublishingError(error, "attachCustomDomainCertificate", logger);
    return {
      tenant,
      state: null,
      record: {
        ...baseRecord,
        status: "error",
        error_code: mapped.code,
        error_message: mapped.message,
        verified_at: null,
      },
    };
  }

  let state: TenantState;
  try {
    state = await publisher.waitForTenantDeployed(tenant.id, 30_000);
  } catch (error) {
    if (error instanceof AppError && error.code === "publishing_timeout") {
      state = (await publisher.getTenant(tenant.id)) ?? tenant;
    } else {
      const mapped = mapPublishingError(error, "waitCustomDomainTenant", logger);
      return {
        tenant,
        state: tenant,
        record: {
          ...baseRecord,
          status: "verifying",
          error_code: "tenant_provisioning",
          error_message: mapped.message,
          verified_at: null,
        },
      };
    }
  }

  const expected = domains.map((item) => item.toLowerCase());
  const activeDomains = (state?.domains ?? []).filter(
    (item) =>
      item.status === "active" &&
      expected.includes(item.domain.toLowerCase()) &&
      (item.statusReasonCode === "https-tenant-certificate" ||
        item.statusReasonCode === undefined),
  );
  const allActive =
    state?.status === "Deployed" && state.enabled && activeDomains.length === expected.length;
  if (allActive) {
    return {
      tenant,
      state,
      record: {
        ...baseRecord,
        status: "active",
        error_code: null,
        error_message: null,
        verified_at: new Date(),
      },
    };
  }

  const reason = (state?.domains ?? [])
    .map((item) => item.statusReasonCode)
    .find((code) => code && code !== "not-evaluated");
  let errorCode = "certificate_pending";
  let message =
    "CloudFront está aplicando el certificado y activando HTTPS. Vuelve a verificar en unos minutos.";
  if (reason === "domain-control-not-established") {
    errorCode = "domain_control_pending";
    message =
      "CloudFront aún no puede verificar el control del dominio. Revisa los registros DNS y vuelve a intentarlo en unos minutos.";
  } else if (state?.status === "Deployed" && !state.enabled) {
    errorCode = "tenant_disabled";
    message = "El tenant del dominio está deshabilitado. Vuelve a verificar para reactivarlo.";
  }
  return {
    tenant,
    state,
    record: {
      ...baseRecord,
      status: "verifying",
      error_code: errorCode,
      error_message: message,
      verified_at: null,
    },
  };
}

export async function requireUsableCustomDomain(
  database: AppDatabase,
  workspaceId: string,
  domainId: string,
) {
  const domain = await database.db
    .selectFrom("domains")
    .selectAll()
    .where("id", "=", domainId)
    .where("workspace_id", "=", workspaceId)
    .where("deleted_at", "is", null)
    .executeTakeFirst();
  if (!domain) throw new ValidationError("El dominio no pertenece al workspace");
  if (domain.status !== "active") {
    throw new ConflictError("El dominio no está activo", "domain_not_active");
  }
  return domain;
}

export async function ensureDomainAvailableForFunnel(
  database: AppDatabase,
  workspaceId: string,
  funnelId: string | null,
  domainId: string,
) {
  const row = await database.db
    .selectFrom("funnels")
    .select(["id", "name"])
    .where("workspace_id", "=", workspaceId)
    .where("domain_id", "=", domainId)
    .where("deleted_at", "is", null)
    .where("id", "!=", funnelId ?? "")
    .executeTakeFirst();
  if (row) {
    throw new ConflictError(
      `El dominio ya está asignado al funnel "${row.name}"`,
      "domain_in_use",
    );
  }
}
