export const multiFunnelDomainsSql = `
DROP INDEX IF EXISTS funnels_domain_uq;
DELETE FROM domains WHERE deleted_at IS NOT NULL;
`;
