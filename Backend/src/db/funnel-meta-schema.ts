export const funnelMetaSchemaSql = `
ALTER TABLE funnels ADD COLUMN IF NOT EXISTS meta_pixel_id text;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'funnels_meta_pixel_id_check'
  ) THEN
    ALTER TABLE funnels ADD CONSTRAINT funnels_meta_pixel_id_check
      CHECK (meta_pixel_id IS NULL OR meta_pixel_id ~ '^[0-9]{5,30}$');
  END IF;
END
$$;
`;
