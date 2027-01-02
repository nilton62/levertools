import type { AppDatabase } from "./index.js";
import { schemaSql } from "./schema.js";
import { skillsSql } from "./skills-schema.js";
import { freeformSql } from "./freeform-schema.js";
import { integrationsSql } from "./integrations-schema.js";
import { adcomboOffersSql } from "./adcombo-offers-schema.js";
import { metaPixelsSql } from "./meta-pixels-schema.js";
import { funnelMetaSchemaSql } from "./funnel-meta-schema.js";
import { publishingSchemaSql } from "./publishing-schema.js";
import { platformSubdomainsSql } from "./platform-subdomains-schema.js";
import { customDomainAcmSql } from "./custom-domain-acm-schema.js";
import { cleanupSeedDomainsSql } from "./cleanup-seed-domains-schema.js";
import { multiFunnelDomainsSql } from "./multi-funnel-domains-schema.js";
import { funnelStepsSlugSql } from "./funnel-steps-slug-schema.js";
import { funnelStepsRootSql } from "./funnel-steps-root-schema.js";
import { authCodesSql } from "./auth-codes-schema.js";
import { brandLevertoolsSql } from "./brand-levertools-schema.js";
import { emailChangeSql } from "./email-change-schema.js";

const MIGRATIONS = [
  { id: "001_schema", sql: schemaSql },
  { id: "002_skills", sql: skillsSql },
  { id: "003_freeform", sql: freeformSql },
  { id: "004_integrations", sql: integrationsSql },
  { id: "005_adcombo_offers", sql: adcomboOffersSql },
  { id: "006_meta_pixels", sql: metaPixelsSql },
  { id: "007_funnel_meta_pixel", sql: funnelMetaSchemaSql },
  { id: "008_publishing_sites", sql: publishingSchemaSql },
  { id: "009_platform_subdomains", sql: platformSubdomainsSql },
  { id: "010_custom_domain_acm", sql: customDomainAcmSql },
  { id: "011_cleanup_seed_domains", sql: cleanupSeedDomainsSql },
  { id: "012_multi_funnel_domains", sql: multiFunnelDomainsSql },
  { id: "013_funnel_steps_slug", sql: funnelStepsSlugSql },
  { id: "014_funnel_steps_root", sql: funnelStepsRootSql },
  { id: "015_auth_codes", sql: authCodesSql },
  { id: "016_brand_levertools", sql: brandLevertoolsSql },
  { id: "017_email_change", sql: emailChangeSql },
];

export async function runMigrations(database: AppDatabase, log?: { info: (msg: string) => void }) {
  await database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  for (const migration of MIGRATIONS) {
    const applied = await database.db
      .selectFrom("schema_migrations")
      .select("id")
      .where("id", "=", migration.id)
      .executeTakeFirst();
    if (applied) continue;
    await database.exec(migration.sql);
    await database.db
      .insertInto("schema_migrations")
      .values({ id: migration.id })
      .execute();
    log?.info(`Database migration applied: ${migration.id}`);
  }
  log?.info("Database migrations up to date");
}
