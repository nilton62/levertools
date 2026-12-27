export const customDomainAcmSql = `
ALTER TABLE domains ADD COLUMN IF NOT EXISTS acm_certificate_arn text;
ALTER TABLE domains ADD COLUMN IF NOT EXISTS acm_validation jsonb NOT NULL DEFAULT '[]'::jsonb;
`;
