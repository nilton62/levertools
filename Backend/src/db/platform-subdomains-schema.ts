export const platformSubdomainsSql = `
ALTER TABLE domains ADD COLUMN IF NOT EXISTS domain_type text NOT NULL DEFAULT 'custom';
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'domains_domain_type_check'
  ) THEN
    ALTER TABLE domains ADD CONSTRAINT domains_domain_type_check
      CHECK (domain_type IN ('platform','custom'));
  END IF;
END
$$;

UPDATE domains
SET domain_type = 'platform', redirect_apex = false, apex_hostname = NULL
WHERE hostname LIKE '%.levertools-sand.website' AND domain_type <> 'platform';
`;
