# Modelo de datos PostgreSQL

Diseño propuesto para PostgreSQL 19. Usar migraciones versionadas; este documento es el objetivo, no un script ejecutable.

## Convenciones

- PK `uuid` con `gen_random_uuid()`.
- `timestamptz` para fechas; `created_at`, `updated_at`.
- `text` + `CHECK` para enums (más fácil migrar que enums nativos).
- Soft delete `deleted_at timestamptz NULL`.
- JSONB solo para documentos validados (`page_schema`, `props`, `metadata`, `tokens`); no para campos consultables.
- Nombres snake_case en DB; mapear a camelCase en API.
- Roles: `app_rw` (DML), `app_ro` (SELECT), `migrator` (DDL), `admin` (break-glass).
- `app_rw` no tiene `DROP`, `TRUNCATE` ni DDL.

## Identidad

```sql
CREATE TABLE workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro','agency')),
  timezone text NOT NULL DEFAULT 'Europe/Madrid',
  language text NOT NULL DEFAULT 'es' CHECK (language IN ('es','en')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text NOT NULL,
  password_hash text NOT NULL,
  avatar_url text,
  email_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email)) WHERE deleted_at IS NULL;

CREATE TABLE memberships (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','admin','member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);
CREATE UNIQUE INDEX memberships_one_owner
  ON memberships (workspace_id) WHERE role = 'owner';
```

Reglas:

- `owner` único por workspace (índice parcial).
- Un usuario no puede quedarse sin membership; borrar workspace es soft delete + proceso.
- `email` normalizado a lower en aplicación; el índice garantiza unicidad.

## Sesiones y tokens

```sql
CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  csrf_secret text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  idle_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  ip_hash text,
  user_agent text
);
CREATE INDEX sessions_user_idx ON sessions (user_id) WHERE revoked_at IS NULL;
CREATE INDEX sessions_expiry_idx ON sessions (expires_at);

-- Obsoleto para el flujo nuevo; conservar hasta la limpieza posterior (ver requirements/11-auth-email-codes.md).
CREATE TABLE password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Migración 015_auth_codes (implementada).
CREATE TABLE auth_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('email_verification', 'password_reset')),
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 10),
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_codes_user_purpose_idx
  ON auth_codes (user_id, purpose, created_at DESC);
CREATE UNIQUE INDEX auth_codes_one_active_idx
  ON auth_codes (user_id, purpose)
  WHERE consumed_at IS NULL;
```

- Nunca guardar token ni OTP en claro; `auth_codes.code_hash` es HMAC-SHA256 con secreto del servidor y propósito ligado.
- Un solo código activo por `(user_id, purpose)`; al emitir uno nuevo se consumen los activos anteriores en la misma transacción.
- Backfill de `015_auth_codes`: `UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL;` para no bloquear cuentas existentes.
- `email_verification_tokens` era una propuesta antigua y no forma parte del esquema actual; el flujo OTP unifica verificación y recuperación en `auth_codes`.
- `password_reset_tokens` queda legacy sin uso en el flujo OTP; eliminarla en una migración posterior cuando el flujo nuevo esté estable.
- Migración `016_brand_levertools`: corrige el email/workspace demo existente (`ana@levartools.test` → `ana@levertools.test`, `Levartools`/`levartools` → `Levertools`/`levertools`) y reemplaza textos `Levartools` en `funnel_steps.blocks` y `funnel_publications.schema_snapshot`.
- `ip_hash` con HMAC, no IP completa.
- Revocación por `revoked_at`; purgar sesiones expiradas por job.

## Funnels

```sql
CREATE TABLE funnels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 80),
  slug text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  domain_id uuid,
  theme_id text,
  visitors integer NOT NULL DEFAULT 0 CHECK (visitors >= 0),
  conversions integer NOT NULL DEFAULT 0 CHECK (conversions >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (workspace_id, id)
);
CREATE UNIQUE INDEX funnels_slug_uq
  ON funnels (workspace_id, slug) WHERE deleted_at IS NULL;
CREATE INDEX funnels_workspace_updated_idx
  ON funnels (workspace_id, updated_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX funnels_workspace_status_idx
  ON funnels (workspace_id, status) WHERE deleted_at IS NULL;
```

```sql
CREATE TABLE funnel_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  funnel_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('landing','opt-in','sales','thank-you','checkout')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  position integer NOT NULL CHECK (position >= 0),
  theme_id text NOT NULL,
  max_width integer CHECK (max_width BETWEEN 320 AND 1920),
  font_family text,
  tokens jsonb,
  page_schema jsonb NOT NULL,
  schema_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (workspace_id, funnel_id)
    REFERENCES funnels (workspace_id, id) ON DELETE CASCADE,
  UNIQUE (workspace_id, id),
  UNIQUE (funnel_id, position)
);
CREATE INDEX funnel_steps_funnel_idx ON funnel_steps (funnel_id, position);
```

- `page_schema` contiene `PageSchema` validado; `blocks` se expone al frontend.
- El FK compuesto impide cruzar workspaces.
- `UNIQUE (funnel_id, position)` evita órdenes duplicados; reordenar en transacción (deferrable o update temporal).
- Para reordenar de forma segura, usar posiciones temporales negativas o una transacción con constraint deferrable.

### Dominio y publicación

```sql
CREATE TABLE domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  hostname text NOT NULL,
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
CREATE UNIQUE INDEX domains_hostname_uq ON domains (lower(hostname)) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX domains_one_primary
  ON domains (workspace_id) WHERE is_primary AND deleted_at IS NULL;

ALTER TABLE funnels
  ADD CONSTRAINT funnels_domain_fk
  FOREIGN KEY (workspace_id, domain_id)
  REFERENCES domains (workspace_id, id) ON DELETE RESTRICT;

CREATE TABLE funnel_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  funnel_id uuid NOT NULL,
  revision integer NOT NULL,
  schema_snapshot jsonb NOT NULL,
  content_hash text NOT NULL,
  artifact_key text,
  published_by uuid NOT NULL REFERENCES users(id),
  published_at timestamptz NOT NULL DEFAULT now(),
  unpublished_at timestamptz,
  FOREIGN KEY (workspace_id, funnel_id)
    REFERENCES funnels (workspace_id, id) ON DELETE CASCADE,
  UNIQUE (funnel_id, revision)
);
```

- `funnels.domain_id` debe referenciar `domains(id)` del mismo workspace; añadir FK compuesta `(workspace_id, domain_id)`.
- Un funnel publicado apunta a su revisión vigente (columna `current_publication_id` o consulta por `published_at`).
- `funnel_publications` es inmutable: no UPDATE de `schema_snapshot`.

## Integraciones

```sql
CREATE TABLE integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  key text NOT NULL,
  status text NOT NULL DEFAULT 'available'
    CHECK (status IN ('available','connecting','connected','error')),
  external_account_id text,
  scopes text[],
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  connected_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, key)
);

CREATE TABLE integration_credentials (
  integration_id uuid PRIMARY KEY REFERENCES integrations(id) ON DELETE CASCADE,
  key_id text NOT NULL,
  iv bytea NOT NULL,
  tag bytea NOT NULL,
  ciphertext bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE meta_pixels (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  label text,
  pixel_id text NOT NULL CHECK (pixel_id ~ '^[0-9]{5,30}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX meta_pixels_unique_pixel_idx
  ON meta_pixels (integration_id, pixel_id);

CREATE TABLE adcombo_offers (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  label text,
  adcombo_offer_id integer NOT NULL,
  country_code text NOT NULL,
  price numeric(12,2) NOT NULL,
  currency text,
  variant_id text,
  shipment_price numeric(12,2),
  policy_url text,
  subacc text, subacc2 text, subacc3 text, subacc4 text,
  utm_source text, utm_medium text, utm_campaign text, utm_term text, utm_content text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX adcombo_offers_unique_offer_country_idx
  ON adcombo_offers (integration_id, adcombo_offer_id, country_code);

CREATE TABLE adcombo_orders (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  funnel_id uuid NOT NULL REFERENCES funnels(id) ON DELETE CASCADE,
  step_id uuid,
  offer_id uuid REFERENCES adcombo_offers(id) ON DELETE SET NULL,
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

CREATE TABLE webhook_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  url text NOT NULL,
  secret_ciphertext bytea NOT NULL,
  secret_key_id text NOT NULL,
  events text[] NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_id uuid NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
  event_id text NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz,
  response_status integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (endpoint_id, event_id)
);

CREATE TABLE webhook_inbox (
  provider text NOT NULL,
  event_id text NOT NULL,
  payload jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  PRIMARY KEY (provider, event_id)
);
```

- Credenciales cifradas con AES-256-GCM; AAD = `workspaceId:integrationId` (`ENCRYPTION_KEY_B64` de 32 bytes; fallback derivado solo en dev/test). La API key única de Adcombo se guarda como JSON cifrado `{ apiKey }` en `integration_credentials`; las ofertas múltiples viven en `adcombo_offers` (migración `005_adcombo_offers`; `integrations.config` de `004_integrations` queda como columna legacy sin uso para Adcombo).
- `meta_pixels` (migración `006_meta_pixels`) guarda los IDs de píxel de Facebook Meta por integración/workspace, únicos por `pixel_id`, con etiqueta interna.
- `funnels.meta_pixel_id text` (migración `007_funnel_meta_pixel`) guarda el píxel seleccionado para el funnel al crearlo con IA; se incluye en el snapshot de publicación y se inyecta en las páginas públicas.
- `adcombo_orders` registra cada intento de pedido Adcombo (creado/duplicado/en cola/error), la `offer_id` usada, su `provider_status` sincronizado y referencias internas; no guarda la API key.
- `webhook_inbox` implementa dedupe por proveedor/evento.
- `webhook_deliveries` implementa reintentos e idempotencia.

## IA, leads y auditoría

```sql
CREATE TABLE ai_generations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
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
CREATE INDEX ai_generations_workspace_idx ON ai_generations (workspace_id, created_at DESC);

CREATE TABLE leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  funnel_id uuid NOT NULL,
  step_id uuid NOT NULL,
  email text NOT NULL,
  consent boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (workspace_id, funnel_id)
    REFERENCES funnels (workspace_id, id) ON DELETE CASCADE,
  FOREIGN KEY (workspace_id, step_id)
    REFERENCES funnel_steps (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX leads_workspace_created_idx ON leads (workspace_id, created_at DESC);
CREATE INDEX leads_funnel_created_idx ON leads (funnel_id, created_at DESC);

CREATE TABLE funnel_daily_stats (
  funnel_id uuid NOT NULL REFERENCES funnels(id) ON DELETE CASCADE,
  day date NOT NULL,
  visitors integer NOT NULL DEFAULT 0,
  conversions integer NOT NULL DEFAULT 0,
  PRIMARY KEY (funnel_id, day)
);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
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
CREATE INDEX audit_workspace_created_idx ON audit_events (workspace_id, created_at DESC);
CREATE INDEX audit_action_created_idx ON audit_events (action, created_at DESC);
```

- `audit_events` append-only: `app_rw` solo INSERT/SELECT, sin UPDATE/DELETE.
- `leads.payload` validado y limitado; no guardar tarjetas ni secretos.
- `funnel_daily_stats` evita contar sobre eventos crudos.

## Idempotencia

```sql
CREATE TABLE idempotency_keys (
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
```

- Insertar y ejecutar el efecto en la misma transacción cuando sea posible.
- Si la clave existe con hash distinto → `409`.
- Limpiar expiradas por job.

## RLS

```sql
ALTER TABLE funnels ENABLE ROW LEVEL SECURITY;
ALTER TABLE funnels FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON funnels
  USING (workspace_id = current_setting('app.workspace_id', true)::uuid)
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true)::uuid);
```

- Aplicar a todas las tablas con `workspace_id`.
- `FORCE` para que el owner también cumpla; el rol de app no debe ser superuser/`BYPASSRLS`.
- Set por transacción: `SELECT set_config('app.workspace_id', $1, true)`.
- RLS es defensa en profundidad; la aplicación igualmente filtra.
- Para jobs, setear el workspace en la transacción del job.

## Índices y rendimiento

- `funnels (workspace_id, updated_at DESC)` para listado.
- `funnel_steps (funnel_id, position)` para carga del builder.
- `domains (lower(hostname))` para enrutamiento.
- `sessions (token_hash)` para auth.
- `leads (funnel_id, created_at DESC)` para export/analytics.
- `audit_events (workspace_id, created_at DESC)` para dashboard/auditoría.
- Evitar índices redundantes; revisar `EXPLAIN` con datos reales.

## Migraciones y backups

- Kysely Migrator o `node-pg-migrate` 9.0.1; una migración por cambio, checksum, nunca editar aplicadas.
- Expand/contract: añadir nullable, backfill por lotes, validar, luego `NOT NULL`/drop.
- `CREATE INDEX CONCURRENTLY` fuera de transacción; `lock_timeout`/`statement_timeout`.
- Backup antes de cambios destructivos; PITR; restaurar en staging.
- El rol de migración es distinto del rol de app.

## Datos y retención

- Soft delete 30 días para funnels/dominios; luego purga.
- Auditoría ≥ 1 año.
- Logs 30–90 días.
- Backups 30 días.
- Leads según contrato del workspace; soporte de exportación/borrado.

## Skills de IA y selecci?n

Tablas a?adidas por la migraci?n `002_skills`:

```sql
CREATE TABLE skills (
  id uuid PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  icon text,
  tags text[] NOT NULL DEFAULT '{}',
  is_selectable boolean NOT NULL DEFAULT true,
  is_required boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE skill_versions (
  id uuid PRIMARY KEY,
  skill_id uuid NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  version integer NOT NULL,
  content_md text NOT NULL,
  content_hash text NOT NULL,
  token_count integer NOT NULL DEFAULT 0,
  status text NOT NULL CHECK (status IN ('draft','published','archived')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (skill_id, version)
);

CREATE TABLE skill_bundles (
  id uuid PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  badge text,
  is_recommended boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE skill_bundle_items (
  bundle_id uuid NOT NULL REFERENCES skill_bundles(id) ON DELETE CASCADE,
  skill_id uuid NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bundle_id, skill_id)
);
```

- `ai_generations` a?ade `skill_version_ids jsonb` y `plan jsonb`.
- Solo puede haber una versi?n `published` por skill; las anteriores pasan a `archived`.
- El contenido se sincroniza desde `content/skills/` con `npm run db:sync-skills`.
- El frontend nunca recibe `content_md`; solo metadata p?blica.

## Landing libre (freeform)

Migraci?n `003_freeform`:

```sql
CREATE TABLE landing_artifacts (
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

ALTER TABLE funnel_steps ADD COLUMN render_mode text NOT NULL DEFAULT 'blocks';
ALTER TABLE funnel_steps ADD COLUMN artifact_id uuid REFERENCES landing_artifacts(id) ON DELETE SET NULL;
ALTER TABLE funnel_steps ADD COLUMN artifact_patches jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE ai_generations ADD COLUMN output_format text NOT NULL DEFAULT 'blocks';
ALTER TABLE ai_generations ADD COLUMN artifact_id uuid REFERENCES landing_artifacts(id) ON DELETE SET NULL;
```

- `manifest` contiene `meta`, `palette` y `blocks` detectados (`id`, `type`, `label`, `anchorId`, `fields`) con valores iniciales y claves `nodeId:field`.
- `manifest.palette[]` contiene `{ key, label, value, variable?, count? }`: colores únicos normalizados a `#rrggbb` extraídos de variables CSS (`--lt-primary`, `--lt-bg`, `--lt-surface`, `--lt-text`, etc.) y colores literales hex/rgb/hsl del CSS y atributos de color del HTML. Los manifiestos antiguos sin `palette` se enriquecen al servir el funnel.
- El backend garantiza un `id` de ancla por bloque (`anchorId`) para que enlaces y formularios puedan apuntar a `#seccion`.
- Cada field editable tiene `kind` `text|image|link|video|form`; `image` guarda `src`, `video` guarda `src` de `<video>`/`<iframe>`, `link` guarda `href` de `<a>` o `data-lt-href` de botones y `form` guarda `action`.
- Los parches son `{ nodeId, field: "text"|"image"|"link"|"video"|"form"|"style"|"palette", value }`; se aplican con `parse5` al publicar/renderizar. Los valores de URL se validan en servidor: `https`, `/ruta`, `#ancla` y `data:image/*;base64` para imágenes.
- El parche `palette` (`nodeId: "__palette__"`, `value: { "#original": "#nuevo" }`) reemplaza colores en una sola pasada sobre el CSS y el HTML del artefacto, incluyendo variables CSS, gradientes, sombras y estilos inline; en colores con alpha conserva la opacidad original.
- El HTML se anota con `data-lt-block`, `data-lt-id`, `data-lt-type`, `data-lt-field`, `data-lt-editable`.
- Las operaciones estructurales (`insert`, `improve`, `duplicate`, `move`, `delete`) no mutan artefactos existentes: materializan los parches vigentes, generan una nueva fila en `landing_artifacts` con `version = base + 1`, reanalizan `manifest`/`palette` y el paso se actualiza al nuevo `artifact_id` con `artifact_patches = []`.
- Los formularios con `action` `#ancla` reciben `data-lt-scroll="true"`; el render público añade un script confiable que hace scroll suave al enviar y para enlaces/botones con ancla. Acciones `https` se dejan al comportamiento nativo del navegador (redirección/envío).

## Actualización 2026-12-23 — migración `008_publishing_sites`

- `domains`: `site_id text NOT NULL UNIQUE`, `apex_hostname text`, `redirect_apex boolean NOT NULL DEFAULT true`, `cf_tenant_id text`, `error_message text`. Backfill de `site_id = site_dom_<uuid sin guiones>`.
- `funnels`: `site_id text NOT NULL UNIQUE`, `cf_tenant_id text`, `cf_tenant_name text`. Backfill `site_fun_<uuid sin guiones>`.
- `funnel_publications`: `published_manifest jsonb` con `{ version: 1, targets: [{ kind, siteId, host, tenantId, domainId, files, htmlPaths }] }`.
- Índices: `funnels_active_slug_uq (slug) WHERE deleted_at IS NULL` (subdominios de plataforma globales), `funnels_domain_uq (domain_id) WHERE domain_id IS NOT NULL AND deleted_at IS NULL` (un funnel activo por dominio), `domains_site_id_uq`, `funnels_site_id_uq`.
- Migración idempotente en `src/db/publishing-schema.ts`; los datos demo del seed se actualizan solo por IDs fijos para retirar el antiguo `app.levertools.com` de los dominios de prueba.

## Actualización 2026-12-23 — migración `009_platform_subdomains`

- `domains.domain_type text NOT NULL DEFAULT 'custom'` con `CHECK (domain_type IN ('platform','custom'))`.
- Backfill: dominios existentes con hostname `%.levertools-sand.website` pasan a `platform`, con `redirect_apex=false` y `apex_hostname=NULL`.
- Los subdominios de plataforma comparten la tabla `domains` (hostname único global, `site_id` propio, `cf_tenant_id` del tenant de plataforma) y el índice `funnels_domain_uq` garantiza un funnel activo por subdominio/dominio.

## Actualización 2026-12-24 — migración `013_funnel_steps_slug`

- `funnel_steps.slug text NOT NULL` con backfill por posición: posición 0 = `funnels.slug`, posición N = `{funnels.slug}-paso-{N+1}`.
- Índice único `funnel_steps_funnel_slug_uq (funnel_id, slug)`; la unicidad entre funnels que comparten dominio se valida al publicar.

## Actualización 2026-12-24 — migración `014_funnel_steps_root`

- `funnel_steps.is_root boolean NOT NULL DEFAULT false`; backfill del primer paso en funnels sin dominio asignado.
- Índice único parcial `funnel_steps_one_root (funnel_id) WHERE is_root` para garantizar un único paso principal por funnel.
