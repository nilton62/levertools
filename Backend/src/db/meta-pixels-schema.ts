export const metaPixelsSql = `
CREATE TABLE IF NOT EXISTS meta_pixels (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  label text,
  pixel_id text NOT NULL CHECK (pixel_id ~ '^[0-9]{5,30}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS meta_pixels_workspace_idx
  ON meta_pixels (workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS meta_pixels_integration_idx
  ON meta_pixels (integration_id, created_at ASC);
CREATE UNIQUE INDEX IF NOT EXISTS meta_pixels_unique_pixel_idx
  ON meta_pixels (integration_id, pixel_id);
`;
