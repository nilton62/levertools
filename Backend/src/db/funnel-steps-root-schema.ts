export const funnelStepsRootSql = `
ALTER TABLE funnel_steps ADD COLUMN IF NOT EXISTS is_root boolean NOT NULL DEFAULT false;

UPDATE funnel_steps AS s
SET is_root = true
FROM funnels AS f
WHERE s.funnel_id = f.id
  AND s.position = 0
  AND f.domain_id IS NULL
  AND f.deleted_at IS NULL
  AND s.is_root = false;

CREATE UNIQUE INDEX IF NOT EXISTS funnel_steps_one_root
  ON funnel_steps (funnel_id) WHERE is_root;
`;
