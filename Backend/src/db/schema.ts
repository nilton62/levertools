export const schemaSql = `
CREATE TABLE IF NOT EXISTS workspaces (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro','agency')),
  timezone text NOT NULL DEFAULT 'Europe/Madrid',
  language text NOT NULL DEFAULT 'es' CHECK (language IN ('es','en')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  password_hash text NOT NULL,
  avatar_url text,
  email_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS memberships (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','admin','member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS memberships_one_owner
  ON memberships (workspace_id) WHERE role = 'owner';

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  idle_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  ip_hash text,
  user_agent text
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS domains (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  hostname text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','verifying','active','error')),
  is_primary boolean NOT NULL DEFAULT false,
  verification_token text NOT NULL,
  verified_at timestamptz,
  last_checked_at timestamptz,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (workspace_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS domains_one_primary
  ON domains (workspace_id) WHERE is_primary AND deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS funnels (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 80),
  slug text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  domain_id uuid REFERENCES domains(id) ON DELETE SET NULL,
  theme_id text,
  visitors integer NOT NULL DEFAULT 0 CHECK (visitors >= 0),
  conversions integer NOT NULL DEFAULT 0 CHECK (conversions >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (workspace_id, slug),
  UNIQUE (workspace_id, id)
);
CREATE INDEX IF NOT EXISTS funnels_workspace_updated_idx
  ON funnels (workspace_id, updated_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS funnels_workspace_status_idx
  ON funnels (workspace_id, status) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS funnel_steps (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  funnel_id uuid NOT NULL REFERENCES funnels(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('landing','opt-in','sales','thank-you','checkout')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  position integer NOT NULL CHECK (position >= 0),
  theme_id text NOT NULL,
  max_width integer CHECK (max_width BETWEEN 320 AND 1920),
  font_family text,
  tokens jsonb,
  blocks jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id)
);
CREATE INDEX IF NOT EXISTS funnel_steps_funnel_idx ON funnel_steps (funnel_id, position);
CREATE INDEX IF NOT EXISTS funnel_steps_workspace_idx ON funnel_steps (workspace_id);

CREATE TABLE IF NOT EXISTS funnel_publications (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  funnel_id uuid NOT NULL REFERENCES funnels(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  schema_snapshot jsonb NOT NULL,
  content_hash text NOT NULL,
  artifact_key text,
  published_by uuid NOT NULL REFERENCES users(id),
  published_at timestamptz NOT NULL DEFAULT now(),
  unpublished_at timestamptz,
  UNIQUE (funnel_id, revision)
);
CREATE INDEX IF NOT EXISTS publications_funnel_idx
  ON funnel_publications (funnel_id, published_at DESC);
CREATE INDEX IF NOT EXISTS publications_workspace_idx
  ON funnel_publications (workspace_id, published_at DESC);

CREATE TABLE IF NOT EXISTS integrations (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  key text NOT NULL,
  status text NOT NULL DEFAULT 'available'
    CHECK (status IN ('available','connecting','connected','error')),
  external_account_id text,
  scopes text[],
  connected_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, key)
);

CREATE TABLE IF NOT EXISTS integration_credentials (
  integration_id uuid PRIMARY KEY REFERENCES integrations(id) ON DELETE CASCADE,
  key_id text NOT NULL,
  iv bytea NOT NULL,
  tag bytea NOT NULL,
  ciphertext bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  publications boolean NOT NULL DEFAULT true,
  errors boolean NOT NULL DEFAULT true,
  weekly_digest boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, workspace_id)
);

CREATE TABLE IF NOT EXISTS ai_generations (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id),
  funnel_id uuid,
  prompt text NOT NULL,
  goal text NOT NULL,
  tone text NOT NULL,
  theme_id text,
  status text NOT NULL CHECK (status IN ('generating','proposal','applied','error')),
  proposal jsonb,
  model text,
  input_tokens integer,
  output_tokens integer,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_generations_workspace_idx
  ON ai_generations (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  funnel_id uuid NOT NULL REFERENCES funnels(id) ON DELETE CASCADE,
  step_id uuid NOT NULL REFERENCES funnel_steps(id) ON DELETE CASCADE,
  email text NOT NULL,
  consent boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leads_workspace_created_idx
  ON leads (workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS leads_funnel_created_idx
  ON leads (funnel_id, created_at DESC);

CREATE TABLE IF NOT EXISTS funnel_daily_stats (
  funnel_id uuid NOT NULL REFERENCES funnels(id) ON DELETE CASCADE,
  day date NOT NULL,
  visitors integer NOT NULL DEFAULT 0 CHECK (visitors >= 0),
  conversions integer NOT NULL DEFAULT 0 CHECK (conversions >= 0),
  PRIMARY KEY (funnel_id, day)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY,
  workspace_id uuid,
  actor_id uuid,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  outcome text NOT NULL CHECK (outcome IN ('allowed','denied','error')),
  request_id text,
  ip_hash text,
  user_agent text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_workspace_created_idx
  ON audit_events (workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_action_created_idx
  ON audit_events (action, created_at DESC);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  key text NOT NULL,
  request_hash text NOT NULL,
  response_status integer NOT NULL,
  response_body jsonb,
  resource_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (workspace_id, key)
);
`;

export const rlsSql = `
ALTER TABLE funnels ENABLE ROW LEVEL SECURITY;
ALTER TABLE funnels FORCE ROW LEVEL SECURITY;
CREATE POLICY funnels_tenant_isolation ON funnels
  USING (workspace_id = current_setting('app.workspace_id', true)::uuid)
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true)::uuid);

ALTER TABLE funnel_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE funnel_steps FORCE ROW LEVEL SECURITY;
CREATE POLICY funnel_steps_tenant_isolation ON funnel_steps
  USING (workspace_id = current_setting('app.workspace_id', true)::uuid)
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true)::uuid);

ALTER TABLE domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE domains FORCE ROW LEVEL SECURITY;
CREATE POLICY domains_tenant_isolation ON domains
  USING (workspace_id = current_setting('app.workspace_id', true)::uuid)
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true)::uuid);

ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations FORCE ROW LEVEL SECURITY;
CREATE POLICY integrations_tenant_isolation ON integrations
  USING (workspace_id = current_setting('app.workspace_id', true)::uuid)
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true)::uuid);

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads FORCE ROW LEVEL SECURITY;
CREATE POLICY leads_tenant_isolation ON leads
  USING (workspace_id = current_setting('app.workspace_id', true)::uuid)
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true)::uuid);

ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_events_tenant_isolation ON audit_events
  USING (workspace_id = current_setting('app.workspace_id', true)::uuid)
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true)::uuid);
`;
