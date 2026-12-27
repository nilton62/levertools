export const freeformSql = `
CREATE TABLE IF NOT EXISTS landing_artifacts (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  funnel_id uuid,
  step_id uuid,
  version integer NOT NULL DEFAULT 1,
  html text NOT NULL,
  css text NOT NULL DEFAULT '',
  js text NOT NULL DEFAULT '',
  manifest jsonb NOT NULL DEFAULT '{"meta":{"title":"","description":""},"blocks":[]}'::jsonb,
  content_hash text NOT NULL,
  size_bytes integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS landing_artifacts_workspace_idx
  ON landing_artifacts (workspace_id, created_at DESC);

ALTER TABLE funnel_steps ADD COLUMN IF NOT EXISTS render_mode text NOT NULL DEFAULT 'blocks';
ALTER TABLE funnel_steps ADD COLUMN IF NOT EXISTS artifact_id uuid REFERENCES landing_artifacts(id) ON DELETE SET NULL;
ALTER TABLE funnel_steps ADD COLUMN IF NOT EXISTS artifact_patches jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE ai_generations ADD COLUMN IF NOT EXISTS output_format text NOT NULL DEFAULT 'blocks';
ALTER TABLE ai_generations ADD COLUMN IF NOT EXISTS artifact_id uuid REFERENCES landing_artifacts(id) ON DELETE SET NULL;
`;
