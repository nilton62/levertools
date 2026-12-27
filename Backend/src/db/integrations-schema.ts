export const integrationsSql = `
ALTER TABLE integrations ADD COLUMN IF NOT EXISTS config jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS adcombo_orders (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  funnel_id uuid NOT NULL REFERENCES funnels(id) ON DELETE CASCADE,
  step_id uuid,
  adcombo_order_id text,
  status text NOT NULL CHECK (status IN ('created','duplicate','async_save','error')),
  provider_status text,
  is_double boolean NOT NULL DEFAULT false,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  error_code text,
  error_message text,
  request_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  response_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS adcombo_orders_workspace_idx
  ON adcombo_orders (workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS adcombo_orders_integration_idx
  ON adcombo_orders (integration_id, created_at DESC);
CREATE INDEX IF NOT EXISTS adcombo_orders_adcombo_order_idx
  ON adcombo_orders (adcombo_order_id);
`;
