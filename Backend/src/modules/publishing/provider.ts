export type PublishBucket = "funnels" | "assets";

export interface PublishedFile {
  bucket: PublishBucket;
  key: string;
  body: string | Buffer;
  contentType: string;
  cacheControl: string;
}

export interface PublishedFileRef {
  bucket: PublishBucket;
  key: string;
}

export interface SiteManifest {
  files: PublishedFileRef[];
  htmlPaths: string[];
}

export interface TenantDomainState {
  domain: string;
  status?: string | undefined;
  statusReasonCode?: string | undefined;
  statusReason?: string | undefined;
}

export interface TenantState {
  id: string;
  name?: string | undefined;
  status: string;
  enabled: boolean;
  domains: TenantDomainState[];
}

export interface PlatformTenantInput {
  name: string;
  hostname: string;
  siteId: string;
  existingId?: string | null | undefined;
}

export interface CustomDomainTenantInput {
  name: string;
  domains: string[];
  siteId: string;
  existingId?: string | null | undefined;
  certificateArn?: string | null | undefined;
}

export interface CertificateValidationRecord {
  domain?: string | undefined;
  type: string;
  /** Nombre absoluto del registro de validación ACM (sin punto final). */
  name: string;
  value: string;
  status?: string | undefined;
}

export interface RequestedCertificate {
  arn: string;
  status: string;
  validationRecords: CertificateValidationRecord[];
}

export interface PublishingProvider {
  readonly driver: "mock" | "aws";
  putFiles(siteId: string, files: PublishedFile[]): Promise<void>;
  deleteKeys(siteId: string, files: PublishedFileRef[]): Promise<void>;
  deleteSite(siteId: string): Promise<void>;
  requestCertificate(input: { domains: string[]; idempotencyToken: string }): Promise<RequestedCertificate>;
  describeCertificate(arn: string): Promise<RequestedCertificate>;
  deleteCertificate(arn: string): Promise<void>;
  ensurePlatformTenant(input: PlatformTenantInput): Promise<TenantState>;
  ensureCustomDomainTenant(input: CustomDomainTenantInput): Promise<TenantState>;
  getTenant(tenantId: string): Promise<TenantState | null>;
  waitForTenantDeployed(tenantId: string, timeoutMs?: number): Promise<TenantState>;
  deleteTenant(tenantId: string): Promise<void>;
  invalidateTenant(tenantId: string, paths: string[]): Promise<void>;
}
