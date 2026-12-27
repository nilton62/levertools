# Modelo de datos implementado en PostgreSQL

## 1. Propósito

Dar contexto de la estructura real de la base de datos para diseñar consultas, migraciones, pruebas y nuevas funcionalidades sin asumir un modelo que todavía no existe.

Este documento describe **lo implementado hoy** en `../Backend/src/db/schema.ts`, verificado contra la base PostgreSQL 19.0 del entorno local. No describe el modelo objetivo de `../Backend/docs/architecture/03-data-model.md`; las diferencias se resumen en la sección 9.

## 2. Fuentes de verdad

| Fuente | Uso |
| --- | --- |
| `../Backend/src/db/schema.ts` | DDL ejecutable y fuente principal de este documento |
| `../Backend/src/db/migrate.ts` | Runner y migración `001_schema` |
| `../Backend/src/db/seed.ts` | Datos demo y formas JSONB reales |
| `../Backend/src/modules/` | Consultas, reglas de autorización y validación de aplicación |
| `../Front/docs/design/domain-model.md` | Significado de negocio del frontend |
| `../Front/docs/builder/schema.md` | Forma de `Block` y `PageSchema` |
| `../Backend/docs/architecture/03-data-model.md` | Modelo objetivo, no el esquema actual |

Rutas del Backend: se escriben desde la raíz de `DB/` (`../Backend/...`), no desde este archivo.

## 3. Resumen ejecutivo

- **18 tablas** en `public`: 17 de aplicación y `schema_migrations`.
- **Claves primarias UUID** generadas por la aplicación (`randomUUID()`); el esquema no usa `DEFAULT gen_random_uuid()`.
- **Fechas** con `timestamptz`; `date` solo para agregados diarios.
- **Tenant:** `workspace_id`. La aislamiento es **de aplicación**; no hay RLS activo ni FKs compuestas por workspace.
- **Soft delete:** `workspaces`, `users`, `domains` y `funnels` tienen `deleted_at`. El resto usa borrado físico con `ON DELETE`.
- **JSONB** para `funnel_steps.blocks`, `funnel_steps.tokens`, `funnel_publications.schema_snapshot`, `ai_generations.proposal`, `leads.payload`, `audit_events.metadata` e `idempotency_keys.response_body`.
- **Sin triggers** para `updated_at`, contadores ni auditoría. Esas reglas viven en la aplicación.
- **Sin roles/grants** en el esquema. El contenedor local usa `lever`, que es superusuario y tiene `BYPASSRLS`.
- **`rlsSql` existe pero no se ejecuta**. No hay políticas RLS en la base actual.
- **Migraciones:** un único ID `001_schema`; `runMigrations` no aplica cambios nuevos a una base ya marcada.
- **Contadores** `funnels.visitors` y `funnels.conversions` se actualizan atómicamente desde la aplicación. `funnel_daily_stats` existe, pero hoy no tiene escritor en `src/`.

## 4. Mapa de dominios

```text
Identidad y acceso
  workspaces, users, memberships, sessions,
  password_reset_tokens, notification_preferences

Funnels y publicación
  funnels, funnel_steps, funnel_publications,
  funnel_daily_stats, leads

Dominios e integraciones
  domains, integrations, integration_credentials

IA, auditoría e idempotencia
  ai_generations, audit_events, idempotency_keys

Infraestructura de esquema
  schema_migrations
```

## 5. Diagrama entidad-relación

Solo se muestran relaciones con foreign key real. Las relaciones lógicas que no tienen FK se explican en la sección 7.

```mermaid
erDiagram
  WORKSPACES ||--o{ MEMBERSHIPS : has
  USERS ||--o{ MEMBERSHIPS : joins
  WORKSPACES ||--o{ SESSIONS : scopes
  USERS ||--o{ SESSIONS : owns
  USERS ||--o{ PASSWORD_RESET_TOKENS : requests
  USERS ||--o{ NOTIFICATION_PREFERENCES : configures
  WORKSPACES ||--o{ NOTIFICATION_PREFERENCES : scopes
  WORKSPACES ||--o{ DOMAINS : owns
  WORKSPACES ||--o{ FUNNELS : owns
  DOMAINS o|--o{ FUNNELS : hosts
  FUNNELS ||--o{ FUNNEL_STEPS : contains
  FUNNELS ||--o{ FUNNEL_PUBLICATIONS : publishes
  USERS ||--o{ FUNNEL_PUBLICATIONS : authorizes
  FUNNELS ||--o{ FUNNEL_DAILY_STATS : aggregates
  FUNNELS ||--o{ LEADS : captures
  FUNNEL_STEPS ||--o{ LEADS : receives
  WORKSPACES ||--o{ INTEGRATIONS : enables
  INTEGRATIONS ||--o| INTEGRATION_CREDENTIALS : stores
  WORKSPACES ||--o{ AI_GENERATIONS : scopes
  USERS ||--o{ AI_GENERATIONS : requests
  WORKSPACES ||--o{ IDEMPOTENCY_KEYS : scopes
```

`audit_events` no tiene FKs; se omite del diagrama para no sugerir integridad que no existe.

## 6. Catálogo de tablas

Notación: `PK` primary key, `FK` foreign key, `NN` not null, `UQ` unique, `CK` check. Los tipos son los de PostgreSQL 19.0.

### 6.1 Identidad y acceso

#### `workspaces`

Raíz de tenancy. Agrupa funnels, dominios, integraciones, miembros y auditoría.

```text
id            uuid PK
name          text NN CK 1..120
slug          text NN UQ CK kebab-case
plan          text NN DEFAULT 'free' CK free|pro|agency
timezone      text NN DEFAULT 'Europe/Madrid'
language      text NN DEFAULT 'es' CK es|en
created_at    timestamptz NN DEFAULT now()
updated_at    timestamptz NN DEFAULT now()
deleted_at    timestamptz
```

- `UQ (slug)` global, no parcial por `deleted_at`.
- No hay FK desde `workspaces` a otra tabla.

#### `users`

Identidad global. Un usuario puede pertenecer a varios workspaces mediante `memberships`.

```text
id                uuid PK
email             text NN UQ
name              text NN CK 1..120
password_hash     text NN
avatar_url        text
email_verified_at timestamptz
created_at        timestamptz NN DEFAULT now()
updated_at        timestamptz NN DEFAULT now()
deleted_at        timestamptz
```

- `UQ (email)` es case-sensitive en la base; la aplicación normaliza a minúsculas (`auth/routes.ts`).
- No hay índice `lower(email)` ni unicidad parcial por `deleted_at`.
- No existe tabla `email_verification_tokens`.

#### `memberships`

Relación usuario-workspace y rol.

```text
workspace_id uuid NN FK -> workspaces(id) ON DELETE CASCADE
user_id      uuid NN FK -> users(id) ON DELETE CASCADE
role         text NN CK owner|admin|member
created_at   timestamptz NN DEFAULT now()
PK (workspace_id, user_id)
```

- `memberships_one_owner`: índice único parcial `(workspace_id) WHERE role = 'owner'`.
- No hay `ON UPDATE` explícito; se usa el default `NO ACTION`.

#### `sessions`

Sesión opaca por hash de token. La sesión fija el workspace activo.

```text
id              uuid PK
user_id         uuid NN FK -> users(id) ON DELETE CASCADE
workspace_id    uuid NN FK -> workspaces(id) ON DELETE CASCADE
token_hash      text NN UQ
created_at      timestamptz NN DEFAULT now()
last_used_at    timestamptz NN DEFAULT now()
expires_at      timestamptz NN
idle_expires_at timestamptz NN
revoked_at      timestamptz
ip_hash         text
user_agent      text
```

- `sessions_user_idx`: parcial `(user_id) WHERE revoked_at IS NULL`.
- `sessions_expiry_idx`: `(expires_at)`.
- No existe `csrf_secret`; el CSRF se maneja en la capa HTTP.

#### `password_reset_tokens`

```text
id         uuid PK
user_id    uuid NN FK -> users(id) ON DELETE CASCADE
token_hash text NN UQ
expires_at timestamptz NN
used_at    timestamptz
created_at timestamptz NN DEFAULT now()
```

- Solo se guarda el hash; nunca el token en claro.
- No hay índice adicional por `user_id`; revisar si se consulta por usuario.

#### `notification_preferences`

```text
user_id       uuid NN FK -> users(id) ON DELETE CASCADE
workspace_id  uuid NN FK -> workspaces(id) ON DELETE CASCADE
publications  boolean NN DEFAULT true
errors        boolean NN DEFAULT true
weekly_digest boolean NN DEFAULT false
updated_at    timestamptz NN DEFAULT now()
PK (user_id, workspace_id)
```

### 6.2 Funnels y publicación

#### `funnels`

Entidad raíz del funnel. `visitors` y `conversions` son contadores denormalizados.

```text
id           uuid PK
workspace_id uuid NN FK -> workspaces(id) ON DELETE CASCADE
name         text NN CK 3..80
slug         text NN
status       text NN DEFAULT 'draft' CK draft|published|archived
domain_id    uuid FK -> domains(id) ON DELETE SET NULL
theme_id     text
visitors     integer NN DEFAULT 0 CK >= 0
conversions  integer NN DEFAULT 0 CK >= 0
created_at   timestamptz NN DEFAULT now()
updated_at   timestamptz NN DEFAULT now()
deleted_at   timestamptz
```

- `UQ (workspace_id, slug)` **no es parcial**: un funnel soft-deleted sigue ocupando el slug.
- `UQ (workspace_id, id)` existe, pero no se usa en FKs compuestas.
- `funnels_workspace_updated_idx`: parcial `(workspace_id, updated_at DESC) WHERE deleted_at IS NULL`.
- `funnels_workspace_status_idx`: parcial `(workspace_id, status) WHERE deleted_at IS NULL`.
- `domain_id` es una FK de una sola columna; la aplicación valida que el dominio sea del mismo workspace y esté activo.
- No hay índice explícito en `domain_id`.

#### `funnel_steps`

Pasos ordenados del funnel. `blocks` contiene el documento de bloques que consume el frontend.

```text
id           uuid PK
workspace_id uuid NN
funnel_id    uuid NN FK -> funnels(id) ON DELETE CASCADE
type         text NN CK landing|opt-in|sales|thank-you|checkout
name         text NN CK 1..120
position     integer NN CK >= 0
theme_id     text NN
max_width    integer CK 320..1920
font_family  text
tokens       jsonb
blocks       jsonb NN DEFAULT '[]'::jsonb
created_at   timestamptz NN DEFAULT now()
updated_at   timestamptz NN DEFAULT now()
```

- `UQ (workspace_id, id)` existe, pero no se usa en FKs compuestas.
- `funnel_steps_funnel_idx`: `(funnel_id, position)` **no es único**.
- `funnel_steps_workspace_idx`: `(workspace_id)`.
- `workspace_id` no tiene FK y no se garantiza en la base que coincida con `funnels.workspace_id`.
- No existe `page_schema` ni `schema_version`; el documento completo se guarda como `blocks`.
- La validación de tipos, profundidad, props y estilos vive en `modules/funnels/validation.ts`.

#### `funnel_publications`

Snapshots inmutables por revisión.

```text
id             uuid PK
workspace_id   uuid NN
funnel_id      uuid NN FK -> funnels(id) ON DELETE CASCADE
revision       integer NN
schema_snapshot jsonb NN
content_hash   text NN
artifact_key   text
published_by   uuid NN FK -> users(id)
published_at   timestamptz NN DEFAULT now()
unpublished_at timestamptz
```

- `UQ (funnel_id, revision)`.
- `publications_funnel_idx`: `(funnel_id, published_at DESC)`.
- `publications_workspace_idx`: `(workspace_id, published_at DESC)`.
- `workspace_id` no tiene FK; la aplicación debe hacerlo coincidir con el funnel.
- `published_by` no tiene `ON DELETE`; borrar un usuario con publicaciones falla por la FK.
- No hay columna `current_publication_id`; la revisión vigente se determina por revisión/fecha.

#### `funnel_daily_stats`

Agregado diario por funnel. **Hoy no tiene escritor en `src/`**; el dashboard lee los contadores de `funnels`.

```text
funnel_id   uuid NN FK -> funnels(id) ON DELETE CASCADE
day         date NN
visitors    integer NN DEFAULT 0 CK >= 0
conversions integer NN DEFAULT 0 CK >= 0
PK (funnel_id, day)
```

#### `leads`

Leads capturados desde páginas públicas.

```text
id           uuid PK
workspace_id uuid NN
funnel_id    uuid NN FK -> funnels(id) ON DELETE CASCADE
step_id      uuid NN FK -> funnel_steps(id) ON DELETE CASCADE
email        text NN
consent      boolean NN DEFAULT false
payload      jsonb NN DEFAULT '{}'::jsonb
ip_hash      text
created_at   timestamptz NN DEFAULT now()
```

- `leads_workspace_created_idx`: `(workspace_id, created_at DESC)`.
- `leads_funnel_created_idx`: `(funnel_id, created_at DESC)`.
- No hay FK de `workspace_id`; la aplicación copia el workspace del funnel.
- No hay índice explícito en `step_id`.
- No hay unicidad de email: un mismo email puede generar varios leads.

### 6.3 Dominios e integraciones

#### `domains`

Hostnames personalizados por workspace.

```text
id                 uuid PK
workspace_id       uuid NN FK -> workspaces(id) ON DELETE CASCADE
hostname           text NN UQ
status             text NN DEFAULT 'pending' CK pending|verifying|active|error
is_primary         boolean NN DEFAULT false
verification_token text NN
verified_at        timestamptz
last_checked_at    timestamptz
error_code         text
created_at         timestamptz NN DEFAULT now()
deleted_at         timestamptz
```

- `UQ (hostname)` global, no parcial; un dominio soft-deleted sigue reservado.
- `UQ (workspace_id, id)`.
- `domains_one_primary`: único parcial `(workspace_id) WHERE is_primary AND deleted_at IS NULL`.
- No hay índice `lower(hostname)`; la aplicación normaliza a minúsculas antes de escribir.

#### `integrations`

Estado de conexión por proveedor y workspace.

```text
id                  uuid PK
workspace_id        uuid NN FK -> workspaces(id) ON DELETE CASCADE
key                 text NN
status              text NN DEFAULT 'available' CK available|connecting|connected|error
external_account_id text
scopes              text[]
connected_at        timestamptz
created_at          timestamptz NN DEFAULT now()
updated_at          timestamptz NN DEFAULT now()
UQ (workspace_id, key)
```

#### `integration_credentials`

Credenciales cifradas; una fila como máximo por integración.

```text
integration_id uuid PK FK -> integrations(id) ON DELETE CASCADE
key_id         text NN
iv             bytea NN
tag            bytea NN
ciphertext     bytea NN
created_at     timestamptz NN DEFAULT now()
```

- El esquema asume cifrado AES-256-GCM en la aplicación; no hay RLS ni permisos separados.

### 6.4 IA, auditoría e idempotencia

#### `ai_generations`

Solicitudes y propuestas de IA.

```text
id            uuid PK
workspace_id  uuid NN FK -> workspaces(id) ON DELETE CASCADE
user_id       uuid NN FK -> users(id)
funnel_id     uuid
prompt        text NN
goal          text NN
tone          text NN
theme_id      text
status        text NN CK generating|proposal|applied|error
proposal      jsonb
model         text
input_tokens  integer
output_tokens integer
error_code    text
created_at    timestamptz NN DEFAULT now()
```

- `ai_generations_workspace_idx`: `(workspace_id, created_at DESC)`.
- `funnel_id` **no tiene FK**: puede quedar apuntando a un funnel borrado.
- `user_id` no tiene `ON DELETE`; borrar un usuario con generaciones falla por la FK.
- `proposal` es JSONB validado en aplicación; no hay constraint de forma.

#### `audit_events`

Auditoría de aplicación.

```text
id            uuid PK
workspace_id  uuid
actor_id      uuid
action        text NN
resource_type text NN
resource_id   text
outcome       text NN CK allowed|denied|error
request_id    text
ip_hash       text
user_agent    text
metadata      jsonb NN DEFAULT '{}'::jsonb
created_at    timestamptz NN DEFAULT now()
```

- `audit_workspace_created_idx`: `(workspace_id, created_at DESC)`.
- `audit_action_created_idx`: `(action, created_at DESC)`.
- `workspace_id` y `actor_id` son nullable y **no tienen FK**.
- No hay enforcement de append-only; el rol de aplicación podría actualizar/borrar.
- Los eventos no se borran al eliminar un workspace; quedan con `workspace_id` lógico.

#### `idempotency_keys`

Respuestas idempotentes por workspace y clave.

```text
workspace_id   uuid NN FK -> workspaces(id) ON DELETE CASCADE
key            text NN
request_hash   text NN
response_status integer NN
response_body  jsonb
resource_id    text
created_at     timestamptz NN DEFAULT now()
expires_at     timestamptz NN
PK (workspace_id, key)
```

### 6.5 Infraestructura de esquema

#### `schema_migrations`

Creada por el runner, no por `schemaSql`.

```text
id         text PK
applied_at timestamptz NN DEFAULT now()
```

- Estado actual: `001_schema`.

## 7. Relaciones y borrado

### 7.1 FKs reales

| Tabla hija | Columna | Tabla padre | ON DELETE |
| --- | --- | --- | --- |
| `memberships` | `workspace_id` | `workspaces(id)` | `CASCADE` |
| `memberships` | `user_id` | `users(id)` | `CASCADE` |
| `sessions` | `user_id` | `users(id)` | `CASCADE` |
| `sessions` | `workspace_id` | `workspaces(id)` | `CASCADE` |
| `password_reset_tokens` | `user_id` | `users(id)` | `CASCADE` |
| `notification_preferences` | `user_id` | `users(id)` | `CASCADE` |
| `notification_preferences` | `workspace_id` | `workspaces(id)` | `CASCADE` |
| `domains` | `workspace_id` | `workspaces(id)` | `CASCADE` |
| `funnels` | `workspace_id` | `workspaces(id)` | `CASCADE` |
| `funnels` | `domain_id` | `domains(id)` | `SET NULL` |
| `funnel_steps` | `funnel_id` | `funnels(id)` | `CASCADE` |
| `funnel_publications` | `funnel_id` | `funnels(id)` | `CASCADE` |
| `funnel_publications` | `published_by` | `users(id)` | `NO ACTION` |
| `funnel_daily_stats` | `funnel_id` | `funnels(id)` | `CASCADE` |
| `leads` | `funnel_id` | `funnels(id)` | `CASCADE` |
| `leads` | `step_id` | `funnel_steps(id)` | `CASCADE` |
| `integrations` | `workspace_id` | `workspaces(id)` | `CASCADE` |
| `integration_credentials` | `integration_id` | `integrations(id)` | `CASCADE` |
| `ai_generations` | `workspace_id` | `workspaces(id)` | `CASCADE` |
| `ai_generations` | `user_id` | `users(id)` | `NO ACTION` |
| `idempotency_keys` | `workspace_id` | `workspaces(id)` | `CASCADE` |

### 7.2 Relaciones lógicas sin FK

Estas columnas se validan en la aplicación o simplemente se copian; la base no las protege:

- `funnel_steps.workspace_id` debe coincidir con `funnels.workspace_id`.
- `funnel_publications.workspace_id` debe coincidir con `funnels.workspace_id`.
- `leads.workspace_id` debe coincidir con `funnels.workspace_id`/`funnel_steps.workspace_id`.
- `ai_generations.funnel_id` es una referencia lógica; no hay FK.
- `audit_events.workspace_id` y `actor_id` son referencias lógicas; no hay FK.
- `funnel_daily_stats` no tiene `workspace_id`; se deriva del funnel.
- `funnels.domain_id` es FK real, pero la pertenencia al mismo workspace la valida la aplicación.

## 8. Índices explícitos

| Índice | Tabla | Definición |
| --- | --- | --- |
| `memberships_one_owner` | `memberships` | único parcial `(workspace_id) WHERE role = 'owner'` |
| `sessions_user_idx` | `sessions` | parcial `(user_id) WHERE revoked_at IS NULL` |
| `sessions_expiry_idx` | `sessions` | `(expires_at)` |
| `domains_one_primary` | `domains` | único parcial `(workspace_id) WHERE is_primary AND deleted_at IS NULL` |
| `funnels_workspace_updated_idx` | `funnels` | parcial `(workspace_id, updated_at DESC) WHERE deleted_at IS NULL` |
| `funnels_workspace_status_idx` | `funnels` | parcial `(workspace_id, status) WHERE deleted_at IS NULL` |
| `funnel_steps_funnel_idx` | `funnel_steps` | `(funnel_id, position)` |
| `funnel_steps_workspace_idx` | `funnel_steps` | `(workspace_id)` |
| `publications_funnel_idx` | `funnel_publications` | `(funnel_id, published_at DESC)` |
| `publications_workspace_idx` | `funnel_publications` | `(workspace_id, published_at DESC)` |
| `ai_generations_workspace_idx` | `ai_generations` | `(workspace_id, created_at DESC)` |
| `leads_workspace_created_idx` | `leads` | `(workspace_id, created_at DESC)` |
| `leads_funnel_created_idx` | `leads` | `(funnel_id, created_at DESC)` |
| `audit_workspace_created_idx` | `audit_events` | `(workspace_id, created_at DESC)` |
| `audit_action_created_idx` | `audit_events` | `(action, created_at DESC)` |

Además existen los índices implícitos de PK y de constraints `UNIQUE` (`users_email_key`, `workspaces_slug_key`, `domains_hostname_key`, `funnel_publications_funnel_id_revision_key`, etc.).

FKs sin índice explícito que conviene revisar según consultas reales: `funnels.domain_id`, `funnel_publications.published_by`, `leads.step_id`, `ai_generations.user_id`, `password_reset_tokens.user_id`. No crear índices sin una consulta que los justifique.

## 9. Diferencias con el modelo objetivo del Backend

`../Backend/docs/architecture/03-data-model.md` es un diseño objetivo. El esquema real ya difiere en puntos importantes:

| Tema | Implementado (`schema.ts`) | Objetivo (`03-data-model.md`) |
| --- | --- | --- |
| Defaults UUID | Generados por app; sin default SQL | `gen_random_uuid()` |
| Email de usuario | `UNIQUE(email)` case-sensitive | Índice único `lower(email)` parcial por no borrado |
| Sesiones | Sin `csrf_secret` | Incluye `csrf_secret` |
| Verificación de email | No existe tabla | `email_verification_tokens` |
| Slug de funnel | `UNIQUE(workspace_id, slug)` no parcial | Índice único parcial `deleted_at IS NULL` |
| Dominio de funnel | FK simple `domain_id` | FK compuesta `(workspace_id, domain_id)` |
| Pasos | `blocks` JSONB, sin `schema_version` | `page_schema` JSONB + `schema_version` |
| Orden de pasos | Índice no único `(funnel_id, position)` | `UNIQUE(funnel_id, position)` |
| Hostname | `UNIQUE(hostname)` no parcial | Único `lower(hostname)` parcial |
| Publicaciones | `workspace_id` sin FK; FK simple a funnel | FKs compuestas por workspace |
| Leads | FKs simples a funnel/step; sin FK de workspace | FKs compuestas por workspace |
| RLS | `rlsSql` no ejecutado; 0 políticas | RLS con `FORCE` en tablas de tenant |
| Roles | Sin roles/grants; `lever` superuser | `app_rw`, `app_ro`, `migrator`, `admin` |
| Webhooks | No existen tablas | `webhook_endpoints`, `webhook_deliveries`, `webhook_inbox` |
| Preferencias | `notification_preferences` existe | No aparece en el objetivo |
| Auditoría | Append-only solo por convención | Append-only por rol/privilegios |
| Publicación vigente | Sin `current_publication_id` | Columna o consulta por revisión/fecha |

No se debe “corregir” el esquema real para igualar el objetivo sin una migración y una decisión explícitas. Ver `../requirements/01-postgresql-docker.md` y la skill `postgresql-migrations-schema-evolution`.

## 10. Formas JSONB relevantes

| Columna | Forma actual | Validación |
| --- | --- | --- |
| `funnel_steps.blocks` | Array de `Block` (`id`, `type`, `order`, `props`, `style?`, `children?`) | `modules/funnels/validation.ts`: máximo 100, profundidad y props |
| `funnel_steps.tokens` | Objeto de tokens de estilo | Validación de aplicación |
| `funnel_publications.schema_snapshot` | Documento tipo `PageSchema` con `version`, `meta`, `themeId`, `settings`, `blocks` | Snapshot generado al publicar |
| `ai_generations.proposal` | Propuesta de landing/bloques | Validación antes de aplicar |
| `leads.payload` | Campos del formulario | Validación de entrada |
| `audit_events.metadata` | Contexto de auditoría | Convención de aplicación |
| `idempotency_keys.response_body` | Respuesta cacheada | Convención de aplicación |

No hay `page_schema` en `funnel_steps`; el frontend recibe `blocks` directamente desde esa columna.

## 11. Datos demo de referencia

El seed es idempotente: si existe `ana@levartools.test`, no vuelve a insertar.

La siguiente tabla refleja lo que crea el seed base, más la fila de `schema_migrations`. `sessions` y `audit_events` adicionales aparecen al usar la aplicación, así que esos conteos pueden variar.

| Tabla | Filas del seed |
| --- | ---: |
| `workspaces` | 1 |
| `users` | 1 |
| `memberships` | 1 |
| `sessions` | 0 |
| `notification_preferences` | 1 |
| `domains` | 3 |
| `funnels` | 3 |
| `funnel_steps` | 7 |
| `funnel_publications` | 1 |
| `integrations` | 6 |
| `audit_events` | 3 |
| `schema_migrations` | 1 |
| `funnel_daily_stats`, `leads`, `integration_credentials`, `ai_generations`, `idempotency_keys`, `password_reset_tokens` | 0 |

El workspace demo es `Levartools` y el usuario demo es `ana@levartools.test`; la contraseña está documentada en `../Backend/AGENTS.md`.

## 12. Cómo inspeccionar la base

```bash
# Tablas
docker exec lever-postgres psql -U lever -d lever -c "\dt"

# Detalle de una tabla
docker exec lever-postgres psql -U lever -d lever -c "\d+ funnels"

# Columnas, constraints e índices
docker exec lever-postgres psql -U lever -d lever -c "\d+ funnel_steps"

# DDL completo
docker exec lever-postgres pg_dump -U lever -d lever --schema-only --no-owner --no-privileges

# Estado de migraciones
docker exec lever-postgres psql -U lever -d lever -c "select * from schema_migrations;"
```

## 13. Riesgos y deuda del modelo actual

- **Aislamiento por workspace solo en aplicación:** no hay RLS activo ni FKs compuestas. Cualquier consulta que olvide `workspace_id` puede mezclar tenants.
- **FKs simples en dominios, pasos, publicaciones y leads:** la base permite referencias cruzadas entre workspaces; la aplicación debe validarlas.
- **Soft delete y unicidad:** `funnels.slug`, `domains.hostname` y `users.email` siguen ocupados después del soft delete.
- **Orden de pasos:** `(funnel_id, position)` no es único; la aplicación debe mantener el orden.
- **`ai_generations.funnel_id` sin FK:** puede quedar huérfano.
- **Auditoría sin FK ni append-only:** los eventos sobreviven al workspace y el rol de aplicación puede modificarlos.
- **Contadores denormalizados:** `funnels.visitors`/`conversions` se actualizan con SQL atómico; `funnel_daily_stats` no se escribe hoy.
- **Sin triggers de `updated_at`:** la aplicación debe actualizarlo.
- **`rlsSql` es código no ejecutado:** no asumir que las políticas existen.
- **Usuario local superusuario:** `lever` tiene `BYPASSRLS`; no sirve para validar aislamiento.

## 14. Protocolo para cambiar el esquema

1. Modificar `../Backend/src/db/schema.ts` solo como parte de una migración nueva.
2. Añadir un paso/ID idempotente en `../Backend/src/db/migrate.ts`; `001_schema` ya no se reaplica.
3. Probar desde una base vacía y desde una copia con datos reales.
4. Actualizar este documento y el modelo objetivo si la decisión cambia el diseño.
5. Validar con `postgresql-migrations-schema-evolution`, `postgresql-constraints-integrity` y `postgresql-testing-schema-validation`.

## 15. Ver también

- [`../requirements/01-postgresql-docker.md`](../requirements/01-postgresql-docker.md) — stack PostgreSQL local y operación.
- [`../requirements/02-retirar-redis.md`](../requirements/02-retirar-redis.md) — retiro de Redis del stack de base de datos.
- `../Backend/docs/architecture/03-data-model.md` — modelo objetivo, no implementado.
- `../Front/docs/design/domain-model.md` — significado de negocio de las entidades.
- `../Front/docs/builder/schema.md` — forma de `PageSchema` y bloques.
- `.opencode/skills/postgresql-database-architecture/` y `relational-data-modeling` — criterios de diseño.
