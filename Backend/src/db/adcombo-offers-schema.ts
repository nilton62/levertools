export const adcomboOffersSql = `
CREATE TABLE IF NOT EXISTS adcombo_offers (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  label text,
  adcombo_offer_id integer NOT NULL CHECK (adcombo_offer_id > 0 AND adcombo_offer_id <= 2147483647),
  country_code text NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  price numeric(12,2) NOT NULL CHECK (price >= 0),
  currency text CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  variant_id text,
  shipment_price numeric(12,2) CHECK (shipment_price IS NULL OR shipment_price >= 0),
  policy_url text,
  subacc text,
  subacc2 text,
  subacc3 text,
  subacc4 text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_term text,
  utm_content text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS adcombo_offers_workspace_idx
  ON adcombo_offers (workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS adcombo_offers_integration_idx
  ON adcombo_offers (integration_id, created_at ASC);
CREATE UNIQUE INDEX IF NOT EXISTS adcombo_offers_unique_offer_country_idx
  ON adcombo_offers (integration_id, adcombo_offer_id, country_code);

ALTER TABLE adcombo_orders ADD COLUMN IF NOT EXISTS offer_id uuid REFERENCES adcombo_offers(id) ON DELETE SET NULL;
`;
