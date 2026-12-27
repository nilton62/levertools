import { randomUUID } from "node:crypto";
import {
  ACMClient,
  DeleteCertificateCommand,
  DescribeCertificateCommand,
  RequestCertificateCommand,
} from "@aws-sdk/client-acm";
import {
  CloudFrontClient,
  CreateDistributionTenantCommand,
  CreateInvalidationForDistributionTenantCommand,
  DeleteDistributionTenantCommand,
  GetDistributionTenantCommand,
  UpdateDistributionTenantCommand,
} from "@aws-sdk/client-cloudfront";
import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { Config } from "../../config.js";
import { AppError, ServiceUnavailableError } from "../../errors.js";
import type {
  CertificateValidationRecord,
  CustomDomainTenantInput,
  PlatformTenantInput,
  PublishedFile,
  PublishedFileRef,
  PublishingProvider,
  RequestedCertificate,
  TenantDomainState,
  TenantState,
} from "./provider.js";

type Logger = {
  info: (obj: unknown, msg?: string) => void;
  warn: (obj: unknown, msg?: string) => void;
  error?: (obj: unknown, msg?: string) => void;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNotFound(error: unknown) {
  const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
  const name = (error as { name?: string })?.name ?? "";
  return (
    status === 404 ||
    name === "EntityNotFound" ||
    name === "NoSuchEntity" ||
    name === "NotFoundException"
  );
}

async function mapLimit<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let index = 0;
  async function run() {
    while (index < items.length) {
      const current = items[index++];
      if (current !== undefined) await worker(current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
}

function cleanCustomizations(raw: any) {
  if (!raw) return undefined;
  const output: Record<string, unknown> = {};
  if (raw.WebAcl) output.WebAcl = raw.WebAcl;
  if (raw.Certificate?.Arn) output.Certificate = { Arn: raw.Certificate.Arn };
  if (raw.GeoRestrictions?.RestrictionType) output.GeoRestrictions = raw.GeoRestrictions;
  return Object.keys(output).length ? output : undefined;
}

function toTenantState(tenant: any): TenantState {
  return {
    id: String(tenant.Id),
    name: tenant.Name,
    status: String(tenant.Status ?? "Unknown"),
    enabled: tenant.Enabled === true,
    domains: Array.isArray(tenant.Domains)
      ? tenant.Domains.map((domain: any): TenantDomainState => ({
          domain: String(domain.Domain),
          status: domain.Status,
          statusReasonCode: domain.StatusReasonCode,
          statusReason: domain.StatusReason,
        }))
      : [],
  };
}

export class AwsPublishingProvider implements PublishingProvider {
  readonly driver = "aws" as const;
  private readonly s3: S3Client;
  private readonly cloudfront: CloudFrontClient;
  private readonly acm: ACMClient;

  constructor(
    private readonly config: Config,
    private readonly logger: Logger,
  ) {
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID ?? process.env.ACCES_KEY;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY ?? process.env.KEY_SECRET;
    const sessionToken = process.env.AWS_SESSION_TOKEN;
    const credentials =
      accessKeyId && secretAccessKey
        ? { accessKeyId, secretAccessKey, ...(sessionToken ? { sessionToken } : {}) }
        : undefined;

    this.s3 = new S3Client({
      region: config.AWS_REGION,
      ...(credentials ? { credentials } : {}),
    });
    this.cloudfront = new CloudFrontClient({
      region: "us-east-1",
      ...(credentials ? { credentials } : {}),
    });
    this.acm = new ACMClient({
      region: "us-east-1",
      ...(credentials ? { credentials } : {}),
    });
  }

  private bucketName(bucket: "funnels" | "assets") {
    return bucket === "funnels"
      ? (this.config.S3_FUNNELS_BUCKET as string)
      : (this.config.S3_ASSETS_BUCKET as string);
  }

  private siteKey(siteId: string, key: string) {
    return `sites/${siteId}/${key.replace(/^\/+/, "")}`;
  }

  async putFiles(siteId: string, files: PublishedFile[]) {
    await mapLimit(files, 8, async (file) => {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucketName(file.bucket),
          Key: this.siteKey(siteId, file.key),
          Body: file.body,
          ContentType: file.contentType,
          CacheControl: file.cacheControl,
        }),
      );
    });
  }

  async deleteKeys(siteId: string, files: PublishedFileRef[]) {
    const grouped = new Map<"funnels" | "assets", string[]>();
    for (const file of files) {
      const keys = grouped.get(file.bucket) ?? [];
      keys.push(this.siteKey(siteId, file.key));
      grouped.set(file.bucket, keys);
    }
    for (const [bucket, keys] of grouped) {
      for (let index = 0; index < keys.length; index += 1000) {
        const batch = keys.slice(index, index + 1000);
        await this.s3.send(
          new DeleteObjectsCommand({
            Bucket: this.bucketName(bucket),
            Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
          }),
        );
      }
    }
  }

  private mapCertificate(arn: string, certificate: any): RequestedCertificate {
    const records: CertificateValidationRecord[] = Array.isArray(certificate?.DomainValidationOptions)
      ? certificate.DomainValidationOptions.filter((option: any) => option?.ResourceRecord)
          .map((option: any) => ({
            domain: option.DomainName,
            type: String(option.ResourceRecord.Type ?? "CNAME"),
            name: String(option.ResourceRecord.Name ?? "").replace(/\.$/, ""),
            value: String(option.ResourceRecord.Value ?? "").replace(/\.$/, ""),
            status: option.ValidationStatus,
          }))
      : [];
    return {
      arn: String(certificate?.CertificateArn ?? arn),
      status: String(certificate?.Status ?? "UNKNOWN"),
      validationRecords: records,
    };
  }

  async requestCertificate(input: { domains: string[]; idempotencyToken: string }) {
    const [primary, ...alternatives] = input.domains;
    if (!primary) throw new Error("Certificate domains are required");
    const created = await this.acm.send(
      new RequestCertificateCommand({
        DomainName: primary,
        ...(alternatives.length ? { SubjectAlternativeNames: alternatives } : {}),
        ValidationMethod: "DNS",
        IdempotencyToken: input.idempotencyToken.slice(0, 32),
      }),
    );
    const arn = created.CertificateArn;
    if (!arn) {
      throw new ServiceUnavailableError(
        "ACM no devolvió el ARN del certificado.",
        "domain_provisioning_failed",
      );
    }
    for (let attempt = 0; attempt < 10; attempt++) {
      const described = await this.describeCertificate(arn);
      if (described.validationRecords.length || described.status !== "PENDING_VALIDATION") {
        return described;
      }
      await sleep(1000);
    }
    return this.describeCertificate(arn);
  }

  async describeCertificate(arn: string) {
    const result = await this.acm.send(new DescribeCertificateCommand({ CertificateArn: arn }));
    return this.mapCertificate(arn, result.Certificate);
  }

  async deleteCertificate(arn: string) {
    try {
      await this.acm.send(new DeleteCertificateCommand({ CertificateArn: arn }));
    } catch (error) {
      if (!isNotFound(error)) throw error;
    }
  }

  async deleteSite(siteId: string) {
    const prefix = `sites/${siteId}/`;
    for (const bucket of ["funnels", "assets"] as const) {
      let continuationToken: string | undefined;
      do {
        const listed = await this.s3.send(
          new ListObjectsV2Command({
            Bucket: this.bucketName(bucket),
            Prefix: prefix,
            ContinuationToken: continuationToken,
          }),
        );
        const keys = (listed.Contents ?? []).map((item) => item.Key).filter(Boolean) as string[];
        for (let index = 0; index < keys.length; index += 1000) {
          const batch = keys.slice(index, index + 1000);
          await this.s3.send(
            new DeleteObjectsCommand({
              Bucket: this.bucketName(bucket),
              Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
            }),
          );
        }
        continuationToken = listed.IsTruncated ? listed.NextContinuationToken : undefined;
      } while (continuationToken);
    }
  }

  private async fetchTenant(tenantId: string) {
    try {
      const result = await this.cloudfront.send(
        new GetDistributionTenantCommand({ Identifier: tenantId }),
      );
      if (!result.DistributionTenant) return null;
      return { etag: result.ETag ?? "", raw: result.DistributionTenant };
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  private async updateTenant(raw: any, etag: string, patch: Record<string, unknown>) {
    const { Customizations: customPatch, ...rest } = patch as {
      Customizations?: Record<string, unknown>;
      [key: string]: unknown;
    };
    const customizations = customPatch ?? cleanCustomizations(raw.Customizations);
    await this.cloudfront.send(
      new UpdateDistributionTenantCommand({
        Id: raw.Id,
        DistributionId: raw.DistributionId ?? this.config.CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID,
        IfMatch: etag,
        ...rest,
        ...(customizations ? { Customizations: customizations } : {}),
      } as any),
    );
  }

  async ensurePlatformTenant(input: PlatformTenantInput): Promise<TenantState> {
    if (input.existingId) {
      const existing = await this.fetchTenant(input.existingId);
      if (existing) {
        const raw = existing.raw;
        const currentDomains = (raw.Domains ?? [])
          .map((domain: any) => String(domain.Domain).toLowerCase())
          .sort();
        const desiredDomains = [input.hostname.toLowerCase()].sort();
        const currentSiteId = (raw.Parameters ?? []).find((entry: any) => entry.Name === "siteId")?.Value;
        const needsUpdate =
          !raw.Enabled ||
          currentSiteId !== input.siteId ||
          JSON.stringify(currentDomains) !== JSON.stringify(desiredDomains);
        if (needsUpdate) {
          this.logger.info(
            { tenantId: raw.Id, hostname: input.hostname },
            "Updating platform distribution tenant domains",
          );
          await this.updateTenant(raw, existing.etag, {
            Domains: [{ Domain: input.hostname }],
            Parameters: [{ Name: "siteId", Value: input.siteId }],
            ConnectionGroupId:
              raw.ConnectionGroupId ?? this.config.CLOUDFRONT_CONNECTION_GROUP_ID,
            Enabled: true,
          });
        }
        return this.waitForTenantDeployed(input.existingId);
      }
    }

    const result = await this.cloudfront.send(
      new CreateDistributionTenantCommand({
        DistributionId: this.config.CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID,
        Name: input.name,
        Domains: [{ Domain: input.hostname }],
        Parameters: [{ Name: "siteId", Value: input.siteId }],
        ConnectionGroupId: this.config.CLOUDFRONT_CONNECTION_GROUP_ID,
        Enabled: true,
      }),
    );
    const tenantId = result.DistributionTenant?.Id;
    if (!tenantId) {
      throw new ServiceUnavailableError(
        "CloudFront no devolvió el identificador del tenant.",
        "publishing_failed",
      );
    }
    this.logger.info({ tenantId, hostname: input.hostname }, "Platform distribution tenant created");
    return this.waitForTenantDeployed(tenantId);
  }

  async ensureCustomDomainTenant(input: CustomDomainTenantInput): Promise<TenantState> {
    if (input.existingId) {
      const existing = await this.fetchTenant(input.existingId);
      if (existing) {
        const raw = existing.raw;
        const currentDomains = (raw.Domains ?? [])
          .map((domain: any) => String(domain.Domain).toLowerCase())
          .sort();
        const desiredDomains = [...input.domains].map((domain) => domain.toLowerCase()).sort();
        const currentCert = raw.Customizations?.Certificate?.Arn ?? null;
        const desiredCert = input.certificateArn ?? null;
        // Si CloudFront aún no evaluó la cobertura del certificado (p. ej. not-evaluated),
        // forzar un update del tenant para que recalcule el estado del dominio.
        const needsCertEvaluation =
          Boolean(desiredCert) &&
          (raw.Domains ?? []).some(
            (domain: any) => domain.StatusReasonCode !== "https-tenant-certificate",
          );
        const needsUpdate =
          !raw.Enabled ||
          JSON.stringify(currentDomains) !== JSON.stringify(desiredDomains) ||
          Boolean(desiredCert && currentCert !== desiredCert) ||
          needsCertEvaluation;
        if (needsUpdate) {
          const mergedCustomizations: Record<string, unknown> = {
            ...(cleanCustomizations(raw.Customizations) ?? {}),
            ...(desiredCert ? { Certificate: { Arn: desiredCert } } : {}),
          };
          this.logger.info(
            { tenantId: raw.Id, domains: input.domains, certificateArn: desiredCert },
            "Updating custom domain distribution tenant",
          );
          await this.updateTenant(raw, existing.etag, {
            Domains: input.domains.map((domain) => ({ Domain: domain })),
            Parameters: raw.Parameters ?? [{ Name: "siteId", Value: input.siteId }],
            ConnectionGroupId:
              raw.ConnectionGroupId ?? this.config.CLOUDFRONT_CONNECTION_GROUP_ID,
            Enabled: true,
            ...(Object.keys(mergedCustomizations).length
              ? { Customizations: mergedCustomizations }
              : {}),
          });
        }
        return toTenantState(raw);
      }
    }
    const createInput: Record<string, unknown> = {
      DistributionId: this.config.CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID,
      Name: input.name,
      Domains: input.domains.map((domain) => ({ Domain: domain })),
      Parameters: [{ Name: "siteId", Value: input.siteId }],
      ConnectionGroupId: this.config.CLOUDFRONT_CONNECTION_GROUP_ID,
      Enabled: true,
    };
    if (input.certificateArn) {
      createInput.Customizations = { Certificate: { Arn: input.certificateArn } };
    }
    const result = await this.cloudfront.send(
      new CreateDistributionTenantCommand(createInput as any),
    );
    const tenant = result.DistributionTenant;
    if (!tenant?.Id) {
      throw new ServiceUnavailableError(
        "CloudFront no devolvió el identificador del tenant del dominio.",
        "domain_provisioning_failed",
      );
    }
    this.logger.info(
      { tenantId: tenant.Id, domains: input.domains, certificateArn: input.certificateArn ?? null },
      "Custom domain distribution tenant created",
    );
    return toTenantState(tenant);
  }

  async getTenant(tenantId: string) {
    const existing = await this.fetchTenant(tenantId);
    return existing ? toTenantState(existing.raw) : null;
  }

  async waitForTenantDeployed(tenantId: string, timeoutMs = 90_000) {
    const deadline = Date.now() + timeoutMs;
    while (true) {
      const existing = await this.fetchTenant(tenantId);
      if (!existing) {
        throw new AppError(
          502,
          "publishing_failed",
          "CloudFront no encontró el tenant aprovisionado. Intenta de nuevo.",
        );
      }
      const state = toTenantState(existing.raw);
      if (state.status === "Deployed") return state;
      if (Date.now() >= deadline) {
        this.logger.warn(
          { tenantId, status: state.status, timeoutMs },
          "Timed out waiting for distribution tenant deployment",
        );
        throw new AppError(
          504,
          "publishing_timeout",
          "CloudFront está tardando en desplegar el sitio. Vuelve a intentar en unos minutos.",
        );
      }
      await sleep(5000);
    }
  }

  async deleteTenant(tenantId: string) {
    const existing = await this.fetchTenant(tenantId);
    if (!existing) return;
    const raw = existing.raw;

    if (raw.Enabled) {
      this.logger.info({ tenantId }, "Disabling distribution tenant before deletion");
      await this.updateTenant(raw, existing.etag, {
        Domains: (raw.Domains ?? []).map((domain: any) => ({ Domain: domain.Domain })),
        Parameters: raw.Parameters ?? [],
        ConnectionGroupId: raw.ConnectionGroupId ?? this.config.CLOUDFRONT_CONNECTION_GROUP_ID,
        Enabled: false,
      });
    }

    const disableDeadline = Date.now() + 90_000;
    let current = await this.fetchTenant(tenantId);
    while (current && (current.raw.Enabled || current.raw.Status === "InProgress")) {
      if (Date.now() >= disableDeadline) {
        throw new AppError(
          504,
          "publishing_timeout",
          "CloudFront está tardando en deshabilitar el tenant. Intenta de nuevo.",
        );
      }
      await sleep(5000);
      current = await this.fetchTenant(tenantId);
    }
    if (!current) return;

    await this.cloudfront.send(
      new DeleteDistributionTenantCommand({
        Id: tenantId,
        IfMatch: current.etag,
      }),
    );

    const deleteDeadline = Date.now() + 90_000;
    while (true) {
      const check = await this.fetchTenant(tenantId);
      if (!check) {
        this.logger.info({ tenantId }, "Distribution tenant deleted");
        return;
      }
      if (Date.now() >= deleteDeadline) {
        throw new AppError(
          504,
          "publishing_timeout",
          "CloudFront está tardando en eliminar el tenant. Intenta de nuevo.",
        );
      }
      await sleep(5000);
    }
  }

  async invalidateTenant(tenantId: string, paths: string[]) {
    if (!paths.length) return;
    await this.cloudfront.send(
      new CreateInvalidationForDistributionTenantCommand({
        Id: tenantId,
        InvalidationBatch: {
          Paths: { Quantity: paths.length, Items: paths },
          CallerReference: `lt-${Date.now()}-${randomUUID()}`,
        },
      }),
    );
  }
}
