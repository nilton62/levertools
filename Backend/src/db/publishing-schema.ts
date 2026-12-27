export const publishingSchemaSql = `
ALTER TABLE domains ADD COLUMN IF NOT EXISTS site_id text;
ALTER TABLE domains ADD COLUMN IF NOT EXISTS apex_hostname text;
ALTER TABLE domains ADD COLUMN IF NOT EXISTS redirect_apex boolean NOT NULL DEFAULT true;
ALTER TABLE domains ADD COLUMN IF NOT EXISTS cf_tenant_id text;
ALTER TABLE domains ADD COLUMN IF NOT EXISTS error_message text;

UPDATE domains
SET site_id = 'site_dom_' || replace(id::text, '-', '')
WHERE site_id IS NULL;

-- Limpieza de los dominios de demostración antiguos (solo IDs fijos del seed).
UPDATE domains
SET hostname = 'www.cliente-demo.com', apex_hostname = 'cliente-demo.com', status = 'pending'
WHERE id = '44444444-4444-4444-8444-444444444444' AND hostname = 'app.levertools.com';
UPDATE domains
SET hostname = 'www.pending-demo.com', apex_hostname = 'pending-demo.com'
WHERE id = '55555555-5555-4555-8555-555555555555' AND hostname = 'go.cliente.com';
UPDATE domains
SET hostname = 'www.error-demo.com', apex_hostname = 'error-demo.com'
WHERE id = '66666666-6666-4666-8666-666666666666' AND hostname = 'checkout.cliente.com';

UPDATE domains
SET apex_hostname = CASE WHEN hostname LIKE 'www.%' THEN substring(hostname from 5) ELSE hostname END
WHERE apex_hostname IS NULL;

ALTER TABLE domains ALTER COLUMN site_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS domains_site_id_uq ON domains (site_id);

ALTER TABLE funnels ADD COLUMN IF NOT EXISTS site_id text;
ALTER TABLE funnels ADD COLUMN IF NOT EXISTS cf_tenant_id text;
ALTER TABLE funnels ADD COLUMN IF NOT EXISTS cf_tenant_name text;

UPDATE funnels
SET site_id = 'site_fun_' || replace(id::text, '-', '')
WHERE site_id IS NULL;

ALTER TABLE funnels ALTER COLUMN site_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS funnels_site_id_uq ON funnels (site_id);
CREATE UNIQUE INDEX IF NOT EXISTS funnels_active_slug_uq ON funnels (slug) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS funnels_domain_uq ON funnels (domain_id) WHERE domain_id IS NOT NULL AND deleted_at IS NULL;

ALTER TABLE funnel_publications ADD COLUMN IF NOT EXISTS published_manifest jsonb;
`;
