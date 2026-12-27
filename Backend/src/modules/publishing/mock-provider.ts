import { createHash } from "node:crypto";
import type {
  CustomDomainTenantInput,
  PlatformTenantInput,
  PublishedFile,
  PublishedFileRef,
  PublishingProvider,
  TenantState,
} from "./provider.js";

export class MockPublishingProvider implements PublishingProvider {
  readonly driver = "mock" as const;
  readonly sites = new Map<string, Map<string, PublishedFile>>();
  readonly tenants = new Map<string, TenantState>();
  readonly invalidations = new Map<string, string[][]>();

  private tenantId(name: string) {
    const hash = createHash("sha256").update(name).digest("hex").slice(0, 20);
    return `dt_mock_${hash}`;
  }

  async putFiles(siteId: string, files: PublishedFile[]) {
    const site = this.sites.get(siteId) ?? new Map<string, PublishedFile>();
    for (const file of files) {
      site.set(`${file.bucket}:${file.key}`, file);
    }
    this.sites.set(siteId, site);
  }

  async deleteKeys(siteId: string, files: PublishedFileRef[]) {
    const site = this.sites.get(siteId);
    if (!site) return;
    for (const file of files) site.delete(`${file.bucket}:${file.key}`);
  }

  async deleteSite(siteId: string) {
    this.sites.delete(siteId);
  }

  async requestCertificate(input: { domains: string[]; idempotencyToken: string }) {
    const hash = createHash("sha256").update(input.idempotencyToken).digest("hex").slice(0, 20);
    return {
      arn: `arn:aws:acm:us-east-1:000000000000:certificate/mock-${hash}`,
      status: "ISSUED",
      validationRecords: [],
    };
  }

  async describeCertificate(arn: string) {
    return { arn, status: "ISSUED", validationRecords: [] };
  }

  async deleteCertificate(_arn: string) {
    // No-op en el proveedor mock.
  }

  async ensurePlatformTenant(input: PlatformTenantInput): Promise<TenantState> {
    if (input.existingId) {
      const existing = this.tenants.get(input.existingId);
      if (existing) {
        existing.domains = [{ domain: input.hostname, status: "active" }];
        return structuredClone(existing);
      }
    }
    const id = input.existingId ?? this.tenantId(input.name);
    const tenant: TenantState = {
      id,
      name: input.name,
      status: "Deployed",
      enabled: true,
      domains: [{ domain: input.hostname, status: "active" }],
    };
    this.tenants.set(id, tenant);
    return structuredClone(tenant);
  }

  async ensureCustomDomainTenant(input: CustomDomainTenantInput): Promise<TenantState> {
    if (input.existingId) {
      const existing = this.tenants.get(input.existingId);
      if (existing) {
        existing.domains = input.domains.map((domain) => ({
          domain,
          status: "active",
          statusReasonCode: "https-tenant-certificate",
        }));
        return structuredClone(existing);
      }
    }
    const id = input.existingId ?? this.tenantId(input.name);
    const tenant: TenantState = {
      id,
      name: input.name,
      status: "Deployed",
      enabled: true,
      domains: input.domains.map((domain) => ({
        domain,
        status: "active",
        statusReasonCode: "https-tenant-certificate",
      })),
    };
    this.tenants.set(id, tenant);
    return structuredClone(tenant);
  }

  async getTenant(tenantId: string) {
    const tenant = this.tenants.get(tenantId);
    return tenant ? structuredClone(tenant) : null;
  }

  async waitForTenantDeployed(tenantId: string) {
    const tenant = this.tenants.get(tenantId);
    if (!tenant) throw new Error(`Mock tenant ${tenantId} not found`);
    return structuredClone(tenant);
  }

  async deleteTenant(tenantId: string) {
    this.tenants.delete(tenantId);
  }

  async invalidateTenant(tenantId: string, paths: string[]) {
    const list = this.invalidations.get(tenantId) ?? [];
    list.push([...paths]);
    this.invalidations.set(tenantId, list);
  }

  getSiteFile(siteId: string, bucket: "funnels" | "assets", key: string) {
    return this.sites.get(siteId)?.get(`${bucket}:${key}`);
  }

  listSiteKeys(siteId: string) {
    return [...(this.sites.get(siteId)?.keys() ?? [])].sort();
  }
}
