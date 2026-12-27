export const funnelStepsSlugSql = `
ALTER TABLE funnel_steps ADD COLUMN IF NOT EXISTS slug text;

UPDATE funnel_steps AS s
SET slug = CASE
  WHEN s.position = 0 THEN f.slug
  ELSE left(f.slug, 80 - length('-paso-' || (s.position + 1))) || '-paso-' || (s.position + 1)
END
FROM funnels AS f
WHERE s.funnel_id = f.id AND s.slug IS NULL;

ALTER TABLE funnel_steps ALTER COLUMN slug SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS funnel_steps_funnel_slug_uq
  ON funnel_steps (funnel_id, slug);
`;
