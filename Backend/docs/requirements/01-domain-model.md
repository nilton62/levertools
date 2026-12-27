# Modelo de dominio y contrato de datos

Fuente: `../Front/src/lib/api/types.ts`, `../Front/docs/design/domain-model.md`, `../Front/docs/builder/schema.md` y `../Front/src/mocks/fixtures.ts`.

## Tipos base

```ts
type ID = string; // UUID en backend
type ISODate = string; // ISO 8601 UTC
```

Reglas:

- IDs públicos: UUID v4/v7 como string opaco. No exponer secuencias.
- Fechas: ISO 8601 UTC en la API; la zona horaria del workspace solo se usa para presentación.
- Dinero: enteros en centavos (`revenueCents`), nunca floats.
- JSON: `camelCase`; enums estables y documentados.
- No devolver filas de base de datos completas; usar serializers explícitos.

## Workspace

```ts
interface Workspace {
  id: ID;
  name: string;
  slug: string; // único global, minúsculas, kebab-case
  plan: "free" | "pro" | "agency";
}
```

- `slug`: 3–63 caracteres, `^[a-z0-9]+(?:-[a-z0-9]+)*$`, reservado si coincide con rutas del sistema.
- `plan` es de solo lectura para el cliente; billing no está implementado.
- Un workspace agrupa funnels, dominios, integraciones, miembros y auditoría.

## User y Membership

El contrato actual del frontend:

```ts
interface User {
  id: ID;
  workspaceId: ID;
  name: string;
  email: string;
  role: "owner" | "admin" | "member";
  avatarUrl?: string;
}
```

Persistencia recomendada:

- `users`: identidad global (`id`, `email` único normalizado, `name`, `passwordHash`, `avatarUrl`, `emailVerifiedAt`).
- `memberships`: `(workspaceId, userId)` único, `role`, `createdAt`.
- La respuesta `User` se compone con el workspace activo de la sesión.

Reglas:

- Email normalizado a minúsculas para unicidad; conservar el original para visualización.
- Un email pertenece a un solo usuario global.
- Un usuario puede tener varios memberships; la sesión fija el workspace activo.
- `owner` es único por workspace; no se puede eliminar el último owner.
- `avatarUrl` solo `https:` o ruta interna; nunca `data:` en API salvo uploads controlados.
- `emailVerifiedAt` (persistido como `users.email_verified_at`) es obligatorio para iniciar sesión tras el registro con el flujo OTP/Resend; los usuarios existentes se backfillean como verificados en la migración `015_auth_codes` (implementada, ver `11-auth-email-codes.md`).
- Los códigos OTP de verificación de email y recuperación de contraseña son efímeros, de un solo uso y no forman parte del contrato `User`; se almacenan hasheados en `auth_codes` (propósito, expiración, intentos, consumo) y nunca se exponen en DTOs (implementado).

## Funnel

```ts
type FunnelStatus = "draft" | "published" | "archived";

interface Funnel {
  id: ID;
  workspaceId: ID;
  name: string;
  slug: string;
  status: FunnelStatus;
  stepIds: ID[];
  steps: FunnelStep[];
  domainId?: ID;
  themeId?: ID;
  conversions: number;
  visitors: number;
  createdAt: ISODate;
  updatedAt: ISODate;
}
```

Reglas:

- `workspaceId` se deriva del servidor; se ignora si viene en el body.
- `name`: 3–80 caracteres después de `trim`; no vacío.
- `slug`: 3–80, único por workspace entre funnels no eliminados; generado desde el nombre y estabilizado al publicar.
- `status`: transiciones válidas:
  - `draft → published`, `published → draft` (despublicar), `draft|published → archived`, `archived → draft`.
  - Archivar no borra; elimina de la vista pública.
- `stepIds` debe coincidir exactamente con `steps.map(s => s.id)` en la respuesta.
- `conversions`, `visitors`: solo servidor; el cliente no puede escribirlos.
- `themeId`: opcional a nivel funnel; cada paso tiene su propio `themeId`.
- `domainId`: debe pertenecer al mismo workspace y estar `active` para publicar con dominio propio.
- `createdAt`/`updatedAt`: servidor; `updatedAt` cambia en cada mutación.
- `deletedAt`: solo backend; los funnels eliminados no aparecen en la API.

## FunnelStep

```ts
type StepType = "landing" | "opt-in" | "sales" | "thank-you" | "checkout";

interface FunnelStep {
  id: ID;
  funnelId: ID;
  type: StepType;
  name: string;
  order: number;
  themeId: "aurora" | "minimal" | "neon" | "editorial" | "product";
  maxWidth?: number;
  fontFamily?: string;
  tokens?: {
    primary?: string;
    accent?: string;
    bg?: string;
    text?: string;
    surface?: string;
    radius?: string;
  };
  blocks: Block[];
}
```

Reglas:

- `order`: entero ≥ 0, contiguo dentro del funnel; el array `steps` es la fuente de verdad.
- `name`: 1–120 caracteres.
- `maxWidth`: 320–1920 px si existe.
- `fontFamily`: id del catálogo del frontend; validar contra allowlist, no aceptar CSS arbitrario.
- `tokens`: valores de color/radio válidos; allowlist de propiedades; no CSS libre.
- `blocks`: array ordenado; máximo 100 por paso (límite configurable), profundidad máxima 5.
- `funnelId` debe coincidir con el funnel padre; ignorar valores del cliente que lo contradigan.

## Block y BlockStyle

```ts
type BlockType =
  | "hero" | "section" | "columns" | "feature-grid" | "headline" | "text"
  | "link" | "image" | "video" | "button" | "modal" | "card" | "form"
  | "testimonial" | "logo-cloud" | "pricing" | "faq" | "countdown"
  | "cta" | "footer";

interface Block {
  id: ID;
  type: BlockType;
  variant?: string;
  order: number;
  props: Record<string, unknown>;
  style?: BlockStyle;
  children?: Block[];
}
```

- `type` debe existir en el registry; rechazar tipos desconocidos.
- `variant` validada contra las variantes del tipo; no inventar variantes.
- `order` coherente con el array; el servidor reordena si es necesario.
- `props` se valida contra el schema del bloque; máximo 2.000 caracteres por campo de texto.
- URLs: `https:`, ruta relativa que empiece por `/`, o `#`. Rechazar `javascript:`, `data:` (salvo imágenes controladas), `file:` y protocolos desconocidos.
- HTML enriquecido: solo tags/atributos permitidos; sanitizar en servidor antes de guardar/publicar. Sin `<script>`, `<iframe>`, `on*` ni CSS libre.
- `children` solo en `section`, `columns` y `feature-grid`; máximo 50 hijos por contenedor y profundidad 5.
- `props` no puede contener claves de prototipo (`__proto__`, `constructor`, `prototype`).
- `style` se valida por grupos: background, border, effects, layout, typography, media, button, form, responsive, advanced. No aceptar CSS crudo.

### PageSchema

Cada paso se persiste como documento validado:

```ts
interface PageSchema {
  version: 1;
  meta: { title: string; description: string; slug: string };
  themeId: ThemeId;
  settings: {
    maxWidth: number;
    background: "theme" | "dark" | "light" | "gradient";
    fontFamily: "sans" | "display" | "serif";
  };
  blocks: Block[];
}
```

- `version` obligatoria; migraciones explícitas antes de renderizar/publicar.
- Un schema inválido no se guarda ni se publica.
- El backend puede almacenar el documento completo como JSONB validado, pero debe exponer `blocks` en la forma que espera el frontend.

## Domain

```ts
interface Domain {
  id: ID;
  workspaceId: ID;
  hostname: string;
  status: "pending" | "verifying" | "active" | "error";
  isPrimary: boolean;
  verifiedAt?: ISODate;
  createdAt: ISODate;
}
```

- `hostname`: FQDN normalizado (minúsculas, sin esquema, puerto, path ni wildcard), máximo 253 caracteres; IDN convertido a punycode.
- Único global por defecto para evitar secuestros; si producto permite compartir hostnames entre workspaces, cambiar a único por workspace y exigir verificación reforzada.
- `isPrimary`: como máximo uno por workspace; solo dominios `active`.
- `verifiedAt` solo si `status = active`.
- Campos adicionales recomendados (aditivos): `dnsRecords`, `verificationError`, `lastCheckedAt`. El frontend actual no los tipa, pero los necesita para dejar de hardcodear DNS.

## Integration

```ts
interface Integration {
  id: ID;
  workspaceId: ID;
  key: string;
  name: string;
  description: string;
  category: "publicidad" | "cpa";
  status: "available" | "connecting" | "connected" | "error";
  connectedAt?: ISODate;
  hasApiKey?: boolean;
  offers?: AdcomboOffer[];
  pixels?: MetaPixel[];
}

interface MetaPixel {
  id: ID; // UUID interno
  label: string;
  pixelId: string; // 5–30 dígitos
  createdAt: ISODate;
  updatedAt: ISODate;
}

interface AdcomboOffer {
  id: ID; // UUID interno usado por formularios
  label: string;
  offerId: number; // offer_id de Adcombo
  countryCode: string;
  price: number;
  currency?: string;
  variantId?: string;
  shipmentPrice?: number;
  policyUrl?: string;
  subacc?: string;
  subacc2?: string;
  subacc3?: string;
  subacc4?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  createdAt: ISODate;
  updatedAt: ISODate;
}

interface AdcomboOrder {
  id: ID; // UUID interno = ext_in_id
  workspaceId: ID;
  integrationId: ID;
  funnelId: ID;
  stepId?: ID | null;
  offerId?: ID | null;
  adcomboOrderId?: string | null;
  status: "created" | "duplicate" | "async_save" | "error";
  providerStatus?: string | null;
  isDouble: boolean;
  warnings: string[];
  errorCode?: string | null;
  errorMessage?: string | null;
  createdAt: ISODate;
  updatedAt: ISODate;
}
```

- `key` del catálogo: `meta-pixel` (Facebook Meta, categoría `publicidad`) y `adcombo` (Adcombo / Redes CPA, categoría `cpa`). Las integraciones obsoletas de un workspace se eliminan al cargar el catálogo.
- Único por workspace y key.
- `status = connected` exige credenciales válidas y `connectedAt`.
- Tokens/secretos nunca se devuelven; se cifran con AES-256-GCM y AAD de workspace/integración. En Facebook Meta pueden configurarse múltiples píxeles en `meta_pixels` (CRUD, únicos por `pixel_id`). En Adcombo hay una única API key cifrada por integración y múltiples ofertas en `adcombo_offers` (CRUD, únicas por `offer_id + country_code`); los pedidos se registran en `adcombo_orders` con `offer_id`.
- Desconectar revoca la API key y pasa a `available`; conserva ofertas y pedidos históricos.

## SettingsData

```ts
interface SettingsData {
  profile: { name: string; email: string };
  workspace: {
    name: string;
    slug: string;
    plan: "free" | "pro" | "agency";
    timezone: string;
    language: string;
  };
  notifications: {
    publications: boolean;
    errors: boolean;
    weeklyDigest: boolean;
  };
  sessions: SessionInfo[];
}

interface SessionInfo {
  id: ID;
  device: string;
  location: string;
  lastActive: ISODate;
  current: boolean;
}
```

- `timezone`: IANA válida (`Europe/Madrid`, etc.).
- `language`: `es` o `en` inicialmente.
- `sessions` nunca incluye tokens; solo metadatos.
- `email` solo se modifica con reautenticación/verificación; documentado como cambio de frontend.

## AiGeneration

Para auditoría y cuotas, aunque el frontend actual no lo consulte:

```ts
interface AiGeneration {
  id: ID;
  workspaceId: ID;
  userId: ID;
  funnelId?: ID;
  prompt: string;
  goal: "leads" | "ventas" | "registro";
  tone: "profesional" | "cercano" | "directo";
  status: "generating" | "proposal" | "applied" | "error";
  proposal?: AiLandingResponse;
  model?: string;
  error?: string;
  createdAt: ISODate;
}
```

- La propuesta no modifica el funnel hasta que el usuario aplica (PATCH del builder).
- Guardar prompt y versión de modelo para auditoría; retención limitada y sin secretos.
- Validar la propuesta con el mismo schema de `PageSchema`/bloques.

## Relaciones

```text
Workspace 1─* Membership *─1 User
Workspace 1─* Funnel 1─* FunnelStep (blocks como JSONB validado)
Workspace 1─* Domain
Workspace 1─* Integration
Funnel 0..1─1 Domain
Funnel 1─* Publication
Funnel 1─* AiGeneration
Workspace 1─* AuditEvent
Funnel 1─* Lead
```

## Invariantes críticas

1. Todo recurso de workspace lleva `workspaceId` y toda query lo filtra.
2. Un funnel no puede referenciar un dominio de otro workspace.
3. Un `FunnelStep.funnelId` no puede apuntar a otro funnel.
4. `stepIds` y `steps` son consistentes.
5. Solo un dominio principal por workspace.
6. Solo un owner por workspace.
7. Una publicación referencia una revisión inmutable; republicar crea una nueva.
8. Un funnel archivado no se sirve públicamente.
9. Los contadores (`visitors`, `conversions`) solo los modifica el servidor.
10. Los tokens de integración nunca salen del backend.

## Borrado y retención

- Funnels y dominios usan soft delete (`deletedAt`) y se excluyen de listados/consultas públicas.
- La UI dice “no se podrá recuperar”; el backend conserva 30 días para recuperación operativa y luego purga, salvo obligación legal.
- `audit_events` es append-only y se conserva según política (mínimo 1 año).
- Leads y datos personales: retención configurable, exportación/borrado por workspace.
- Publicaciones antiguas se conservan mientras el funnel exista; al borrar, se despublican y eliminan del CDN.
