# Contrato API

Base: `/api`. El frontend usa rutas relativas y `fetch`; no hay proxy en Vite. En producción, frontend y API deben compartir origen o configurar CORS con credenciales.

## Convenciones

- JSON UTF-8, `camelCase`.
- Fechas ISO 8601 UTC; IDs UUID string.
- Cookie de sesión `HttpOnly`; nunca tokens en el body salvo fines concretos (CSRF).
- Errores con `Content-Type: application/problem+json` y campo `message` legible por el cliente.
- `X-Request-Id` en todas las respuestas; se acepta uno válido del cliente o se genera.
- No romper campos existentes. Añadir campos es aceptable; renombrar/eliminar requiere coordinar el frontend.

## Formato de error

```json
{
  "type": "https://api.levertools.com/problems/validation",
  "title": "Request validation failed",
  "status": 422,
  "detail": "Uno o más campos no son válidos.",
  "code": "validation_failed",
  "message": "Uno o más campos no son válidos.",
  "requestId": "req_01...",
  "errors": [
    { "field": "name", "code": "too_short", "message": "Mínimo 3 caracteres." }
  ]
}
```

- `message` es obligatorio y en español: `ApiError` del frontend lo muestra.
- `detail` puede ser técnico pero seguro; nunca stack traces, SQL ni secretos.
- Códigos estables: `invalid_credentials`, `unauthorized`, `forbidden`, `not_found`, `conflict`, `validation_failed`, `rate_limited`, `reauth_required`, `primary_domain_required`, `domain_not_active`, `ai_unavailable`, `internal_error`.
- Códigos del flujo OTP (ver `11-auth-email-codes.md`): `email_not_verified`, `email_already_verified`, `invalid_verification_code`, `invalid_reset_code`, `email_delivery_failed`, `email_not_configured`.

## Status

| Situación | Código |
| --- | --- |
| Lectura correcta | 200 |
| Recurso creado | 201 + `Location` cuando aplique |
| Aceptado asíncrono (email, OAuth start) | 202 |
| Sin contenido (delete/logout) | 204 |
| JSON malformado | 400 |
| No autenticado / sesión expirada | 401 |
| Autenticado sin permiso | 403 o 404 si revelar existencia es riesgoso |
| No encontrado | 404 |
| Conflicto (slug, principal, estado) | 409 |
| Precondición fallida (futuro ETag) | 412 |
| Validación semántica | 422 |
| Rate limit | 429 + `Retry-After` |
| Error interno | 500 |
| Dependencia externa fallida | 502/503/504 |

## Endpoints actuales del frontend

Estos son obligatorios para que la SPA actual funcione. `[AUTH]` = requiere sesión.

### Auth

| Método | Ruta | Body | Respuesta |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | `{email,password}` | `200 AuthResponse` + cookie si el correo está verificado; `403 email_not_verified` si la contraseña es correcta pero falta verificar; `401 invalid_credentials` si no |
| POST | `/api/auth/register` | `{name,email,password}` | `202 { status:"verification_required", email, expiresInSeconds:600, resendAfterSeconds:60 }` sin cookie ni sesión |
| POST | `/api/auth/verify-email` | `{email,code}` | `200 AuthResponse` + cookie + `csrfToken` |
| POST | `/api/auth/verify-email/resend` | `{email}` | `202 { message }` genérico siempre |
| POST | `/api/auth/forgot-password` | `{email}` | `202 { message }` genérico siempre; envía código de recuperación si la cuenta existe |
| POST | `/api/auth/reset-password` | `{email,code,password}` | `204`; código de un solo uso y revoca todas las sesiones |

`AuthResponse`:

```json
{
  "user": { "id": "u_...", "workspaceId": "w_...", "name": "Ana", "email": "ana@...", "role": "owner" },
  "workspace": { "id": "w_...", "name": "Levertools", "slug": "levertools", "plan": "pro" }
}
```

Reglas:

- Login incorrecto: `401 { code: "invalid_credentials", message: "Credenciales inválidas" }`; no revelar si el email existe.
- Registro: nombre 1–120, email válido, password ≥ 12; email duplicado → `409 email_unavailable`. Crea usuario/workspace con `email_verified_at = null`, envía OTP de 6 dígitos por Resend y no establece cookie.
- Fallo de envío de correo en registro: `503 email_delivery_failed` y se revierte la creación de usuario/workspace/código (`503 email_not_configured` si el transporte no está configurado).
- `verify-email`: email normalizado + código de 6 dígitos; marca `email_verified_at`, consume el código y recién entonces crea la sesión. Código incorrecto/expirado/consumido → `400 invalid_verification_code`; cuenta ya verificada → `409 email_already_verified`.
- `verify-email/resend` y `forgot-password`: `202` genérico siempre; cooldown de reenvío de 60 s y rate limits; no filtran existencia de cuentas.
- `reset-password`: `{email,code,password}`; código incorrecto/expirado/consumido → `400 invalid_reset_code`; éxito `204`, revoca todas las sesiones y limpia cookie.
- OTP: 6 dígitos, expira 10 min (verificación) / 15 min (reset), máximo 5 intentos, propósito separado (`email_verification` / `password_reset`).
- La cookie se establece en login/verify-email; el body no contiene tokens salvo `csrfToken`.
- El frontend ya consume este contrato: registro navega a `/verify-email`, login maneja `403 email_not_verified` y reset usa email + código + nueva contraseña (sin `?token=` en la URL).
- Rate limit: 429 con `Retry-After`.

### Dashboard

| Método | Ruta | Respuesta |
| --- | --- | --- |
| GET | `/api/dashboard` `[AUTH]` | `DashboardData` |

```ts
interface DashboardData {
  kpis: { visitors: number; conversions: number; funnels: number; revenueCents: number };
  topFunnels: Array<{ id: string; name: string; conversions: number }>;
  activity: Array<{ id: string; message: string; at: string; type: "publish" | "edit" | "lead" }>;
}
```

- `revenueCents`: 0 hasta que exista billing; no inventar ingresos.
- `activity`: máximo 20 eventos del workspace; mensajes en español.
- `topFunnels`: máximo 5, ordenados por conversiones.

### Funnels

| Método | Ruta | Body | Respuesta |
| --- | --- | --- | --- |
| GET | `/api/funnels` `[AUTH]` | — | 200 `Funnel[]` |
| POST | `/api/funnels` `[AUTH]` | `{name, method:"blank"\|"template"\|"ai"}` | 201 `Funnel` |
| GET | `/api/funnels/:id` `[AUTH]` | — | 200 `Funnel` |
| PATCH | `/api/funnels/:id` `[AUTH]` | `Partial<Funnel>` (el cliente envía el funnel completo) | 200 `Funnel` |
| DELETE | `/api/funnels/:id` `[AUTH]` | — | 204 |
| POST | `/api/funnels/:id/duplicate` `[AUTH]` | — | 201 `Funnel` |
| POST | `/api/funnels/:id/publish` `[AUTH]` | — | 200 `Funnel` |

Detalles:

- `GET /funnels` devuelve un array, no un envelope. No paginar por defecto en MVP; si se añade paginación, debe ser opt-in y coordinada.
- Crear:
  - `blank`: un `landing` con bloques base (hero, text, button).
  - `template`: `landing` + `opt-in` + `thank-you`.
  - `ai`: `landing` + `opt-in` + `sales` + `thank-you` (similar al mock) o el resultado de la propuesta; no llamar a IA dentro de `POST /funnels` sin timeout/cola.
- `PATCH`: el cliente envía `steps`, `stepIds`, `conversions`, `visitors`, `workspaceId`, etc. El servidor:
  - ignora campos de solo lectura (`id`, `workspaceId`, contadores, `createdAt`);
  - valida `steps` y `blocks` completos;
  - actualiza `stepIds` desde `steps`;
  - actualiza `updatedAt`;
  - responde el funnel persistido.
- Sin `version`/ETag en el contrato actual: MVP last-write-wins. Añadir `version` y `If-Match` requiere cambio de frontend.
- `duplicate`: clona pasos/bloques con IDs nuevos, nombre `${name} (copia)`, slug único, estado `draft`, contadores a 0.
- `publish`: preflight (nombre, al menos un paso con contenido, dominio activo si aplica); crea revisión inmutable; estado `published`; `publicUrl` adicional permitido.
- `DELETE`: soft delete; 204; no recuperable desde la UI.

### Domains

| Método | Ruta | Body | Respuesta |
| --- | --- | --- | --- |
| GET | `/api/domains` `[AUTH]` | — | 200 `Domain[]` |
| POST | `/api/domains` `[AUTH]` | `{hostname}` | 201 `Domain` |
| POST | `/api/domains/:id/verify` `[AUTH]` | — | 200 `Domain` |
| PATCH | `/api/domains/:id/primary` `[AUTH]` | — | 200 `Domain` |
| DELETE | `/api/domains/:id` `[AUTH]` | — | 204 |

- `POST`: hostname normalizado; formato FQDN; no duplicado en workspace; no dominio reservado; estado `pending`.
- `verify`: comprobación DNS real con timeout; `active` + `verifiedAt` o `error`; reintentable; rate limited.
- `primary`: solo `active`; desmarca el anterior en la misma transacción.
- `delete`: si es principal, `409 primary_domain_required` salvo que se indique otro; despublica funnels que lo usaban.
- Respuesta puede incluir `dnsRecords`/`verificationError` adicionales; el frontend actual los ignora.

### Integrations

| Método | Ruta | Body | Respuesta |
| --- | --- | --- | --- |
| GET | `/api/integrations` `[AUTH]` | — | 200 `Integration[]` |
| GET | `/api/integrations/:id/meta/pixels` `[AUTH]` | — | 200 `MetaPixel[]` |
| POST | `/api/integrations/:id/meta/pixels` `[AUTH owner/admin]` | `{ label?, pixelId }` | 201 `MetaPixel` |
| PUT | `/api/integrations/:id/meta/pixels/:pixelRecordId` `[AUTH owner/admin]` | `{ label?, pixelId }` | 200 `MetaPixel` |
| DELETE | `/api/integrations/:id/meta/pixels/:pixelRecordId` `[AUTH owner/admin]` | — | 204 |
| PUT | `/api/integrations/:id/adcombo` `[AUTH owner/admin]` | `{ apiKey?: string }` | 200 `Integration` |
| GET | `/api/integrations/:id/adcombo/offers` `[AUTH]` | — | 200 `AdcomboOffer[]` |
| POST | `/api/integrations/:id/adcombo/offers` `[AUTH owner/admin]` | `AdcomboOfferRequest` | 201 `AdcomboOffer` |
| PUT | `/api/integrations/:id/adcombo/offers/:offerId` `[AUTH owner/admin]` | `AdcomboOfferRequest` | 200 `AdcomboOffer` |
| DELETE | `/api/integrations/:id/adcombo/offers/:offerId` `[AUTH owner/admin]` | — | 204 |
| POST | `/api/integrations/:id/adcombo/test` `[AUTH owner/admin]` | — | 200 `{ ok, status }` |
| POST | `/api/integrations/:id/adcombo/status` `[AUTH owner/admin]` | `{ orders? \| ts+te, currency?, extraArgs?, withBuyoutStatus? }` | 200 `{ orders }` |
| GET | `/api/integrations/:id/adcombo/orders` `[AUTH]` | — | 200 `AdcomboOrderSummary[]` |
| POST | `/api/integrations/:id/connect` `[AUTH]` | — | 200 `Integration` (solo Facebook Meta/mock) |
| POST | `/api/integrations/:id/disconnect` `[AUTH]` | — | 200 `Integration` |

- `GET /api/integrations` devuelve `pixels` (`MetaPixel[]`) para Facebook Meta y para Adcombo `hasApiKey` y `offers` (`AdcomboOffer[]`), nunca la API key. La API key es **única por workspace/integración**, pero puede haber múltiples ofertas.
- Píxeles Meta (`meta_pixels`): `MetaPixel = { id, label, pixelId, createdAt, updatedAt }`, `pixelId` numérico de 5–30 dígitos, único por integración; `POST/PUT/DELETE/GET` bajo `/api/integrations/:id/meta/pixels` (duplicado → 409). El estado de `meta-pixel` se deriva de los píxeles: `connected` con ≥1 píxel y `available` con 0; `POST /:id/connect` para Meta devuelve 422 `meta_pixels_required` (no requiere botón Conectar).
- `PUT /api/integrations/:id/adcombo` guarda `apiKey` cifrada en `integration_credentials` (AES-256-GCM; requiere `ENCRYPTION_KEY_B64` en producción). Si ya existía API key, `apiKey` puede omitirse para conservarla. Marca estado `connected`.
- Ofertas Adcombo (`adcombo_offers`): `AdcomboOfferRequest = { label?, offerId, countryCode ISO2, price, currency?, variantId?, shipmentPrice?, policyUrl?, subacc*?, utm*? }`. `POST` crea, `PUT` reemplaza, `DELETE` elimina, `GET` lista; índice único por `(integration_id, adcombo_offer_id, country_code)` → 409 si se duplica. Cada oferta tiene `id` UUID interno usado por los formularios.
- `connect` actual es síncrono en el mock para Facebook Meta. Adcombo exige configuración por `PUT`; para OAuth real se necesita un flujo adicional (ver “Endpoints nuevos”).
- `POST /:id/adcombo/test` prueba la API key con `GET /api/v2/order/status/` (ventana 1h); 401 → 422 `adcombo_invalid_api_key`.
- `POST /:id/adcombo/status` consulta estados en Adcombo (respetar límite 200 req/10 min y máximo 500 pedidos por consulta) y actualiza `adcombo_orders.provider_status`.
- `disconnect` borra credenciales, limpia `config` de Adcombo, conserva historial y deja `available`.
- Nunca devolver tokens, refresh tokens ni secretos; no loguear API keys ni incluirlas en auditoría.

### Settings

| Método | Ruta | Body | Respuesta |
| --- | --- | --- | --- |
| GET | `/api/settings` `[AUTH]` | — | 200 `SettingsData` |
| PATCH | `/api/settings/profile` `[AUTH]` | `{name}` | 200 `SettingsData` |
| POST | `/api/settings/email/request-code` `[AUTH]` | `{}` | 202 `{status:"code_sent",sentTo,expiresInSeconds,resendAfterSeconds}`; envía OTP al correo **actual**; 429 `code_cooldown` |
| POST | `/api/settings/email/verify-code` `[AUTH]` | `{code}` | 200 `{changeToken,expiresInSeconds:900}`; 400 `invalid_email_change_code` |
| PATCH | `/api/settings/email` `[AUTH]` | `{email,token}` | 200 `SettingsData`; 400 `email_change_token_invalid`; 409 `email_taken`; 422 si es igual al actual |
| PATCH | `/api/settings/notifications` `[AUTH]` | `{publications,errors,weeklyDigest}` | 200 `SettingsData` |

- Cada PATCH devuelve el `SettingsData` completo (el frontend lo espera).
- `PATCH /api/settings/workspace` fue **eliminado** (2026-01-02); `workspace` en `SettingsData` es de solo lectura y la pestaña Workspace ya no existe en Settings.
- **Cambiar email**: flujo en 3 pasos — código OTP de 6 dígitos al correo actual (10 min, cooldown 60 s) → verificación que emite un `changeToken` de un solo uso (32 bytes hex, 15 min) → `PATCH` con el nuevo correo y el token. El código nunca se envía al correo nuevo. Ver `07-settings-dashboard.md`.
- **Contraseña**: `POST /api/auth/change-password` con `{currentPassword,newPassword}`; la UI exige además repetir la nueva contraseña y valida coincidencia, longitud ≥ 12 y que sea distinta de la actual.
- **Billing**: sin cobros ni precios; la UI muestra únicamente plan Gratis/Free.
- `sessions` se devuelve en GET; no se acepta escritura por esta ruta.

### AI

| Método | Ruta | Body | Respuesta |
| --- | --- | --- | --- |
| GET | `/api/ai/skills` `[AUTH]` | — | 200 `{ skills, bundles }` (solo metadata pública) |
| POST | `/api/ai/landing` `[AUTH]` | `AiLandingRequest` | 200 `AiLandingResponse` + `provider`/`model`/`skillsUsed`/`plan` |
| POST | `/api/ai/landing/deepseek` `[AUTH]` | `AiLandingRequest` | 200 `AiLandingResponse` + `provider=deepseek` |
| POST | `/api/ai/landing/freeform` `[AUTH]` | `AiLandingRequest` | 200 `{ format:"freeform", name, themeId, blocks: [], artifact, provider, model, skillsUsed, plan }` |
| POST | `/api/ai/landing/freeform/block` `[AUTH]` | `FreeformBlockRequest` | 200 `{ artifact, action, blockId }` |
| POST | `/api/ai/funnel` `[AUTH]` | `AiFunnelRequest` | 201 `{ funnel, provider, model, skillsUsed, references, steps }` |
| POST | `/api/ai/reference/preview` `[AUTH]` | `{ urls: FunnelReferenceInput[] }` | 200 `{ references: ReferencePreviewItem[] }` |
| POST | `/api/ai/block` `[AUTH]` | `AiBlockRequest` | 200 `AiBlockResponse` |

```ts
interface AiLandingRequest {
  prompt: string; // 20–2000 caracteres
  goal: "leads" | "ventas" | "registro";
  tone: "profesional" | "cercano" | "directo";
  themeId?: ThemeId;
  bundleId?: string; // preset: craft-premium, high-conversion, editorial-premium, lead-magnet
  skillIds?: string[]; // slugs seleccionables; máximo 4
}
interface AiLandingResponse {
  name: string;
  themeId: ThemeId;
  blocks: AiLandingBlock[]; // sin IDs; el frontend los asigna
  provider?: string;
  model?: string;
  skillsUsed?: Array<{ id: string; slug: string; name: string; version: number }>;
  plan?: Record<string, unknown> | null;
}
interface FreeformBlockRequest {
  action: "insert" | "improve" | "duplicate" | "delete" | "move";
  artifactId: string; // uuid del artefacto base en landing_artifacts
  patches?: FreeformPatch[]; // se materializan antes de la operación
  blockId: string; // bloque detectado objetivo
  position?: "before" | "after"; // requerido para insert
  direction?: "up" | "down"; // requerido para move
  prompt?: string; // 5–2000, requerido para insert/improve
  bundleId?: string;
  skillIds?: string[]; // máximo 4
}
interface FreeformBlockResponse {
  artifact: FreeformArtifact; // nueva versión con manifest/palette recalculados y patches: []
  action: FreeformBlockRequest["action"];
  blockId: string | null; // bloque nuevo/seleccionado; null tras delete
}
interface AiFunnelRequest {
  prompt: string; // 20–2000
  goal: "leads" | "ventas" | "registro";
  tone: "profesional" | "cercano" | "directo";
  themeId?: ThemeId;
  name?: string; // opcional; si falta se deriva de la landing generada
  bundleId?: string;
  skillIds?: string[];
  adcombo?: { integrationId: string; offerId: string; mode: "landing" | "prelanding" };
  metaPixelId?: string; // 5–30 dígitos, debe existir en meta_pixels del workspace
  references?: Array<{
    url: string; // https obligatorio, máx 1000 chars
    role: "general" | "prelanding" | "landing" | "thank-you";
  }>; // máximo 5 URLs
}
interface AiBlockRequest { type: BlockType; props: BlockProps }
interface AiBlockResponse { props: BlockProps }
```

- `GET /api/ai/skills` devuelve catálogo activo con `selectable`/`required`; nunca devuelve `contentMd`.
- Las skills obligatorias se aplican siempre aunque no se envíen: `lever-landing-composition` + `landing-conversion-audit` en modo bloques; `freeform-landing-contract` + `landing-conversion-audit` en modo libre.
- Si no se envía `bundleId` ni `skillIds`, se usa el bundle recomendado.
- Validar respuesta del proveedor con Zod; máximo 20 bloques en modo bloques; en freeform se valida HTML/CSS/JS y se analiza con `parse5`.
- Errores: 429 cuota, 503/504 proveedor; 422 si una skill/bundle no existe; el frontend conserva el prompt.
- `POST /api/ai/landing/freeform` devuelve `artifact: { id, html, css, js, manifest, patches }`; `html/css/js` se guardan en `landing_artifacts`. El HTML puede incluir iconos SVG inline originales (sin `data-lt-field`); al analizar, el backend elimina scripts/eventos/`<foreignObject>`/`<style>` dentro de SVG y añade `focusable="false"` si falta, preservando paths y estilos del icono.
- `manifest.blocks[]` expone `{ id, type, label, anchorId, fields[] }`; cada field es `{ key, nodeId, field, kind, label, value }` con `kind` en `text|image|link|video|form`.
- `manifest.palette[]` expone los colores detectados en el CSS/HTML generado como `{ key, label, value, variable?, count? }`; `key`/`value` son hex normalizado `#rrggbb` y `label` intenta usar roles semánticos (`Principal`, `Fondo`, `Superficie`, `Texto`, etc.) a partir de variables `--lt-*`; el backend enriquece manifiestos antiguos sin `palette` al cargar el funnel.
- `POST /api/ai/landing/freeform/block` automatiza operaciones estructurales con artefactos freeform:
  - `insert` (`position`) y `improve` llaman a la IA con un prompt y skills obligatorias freeform; devuelven HTML de una sola sección con `data-lt-*`; para `improve` se conserva `data-lt-id`, tipo, label y ancla del bloque objetivo; el CSS/JS nuevo se añade al artefacto.
  - `duplicate`, `delete` y `move` (`direction`) son deterministas: reescriben IDs/anclas duplicados, impiden eliminar el último bloque y reordenan el DOM.
  - Todas las operaciones materializan primero los `patches` recibidos (texto/imagen/video/link/form/palette), reanalizan el HTML (`manifest`, `palette`, `anchorId`), guardan una nueva fila en `landing_artifacts` (`version = base + 1`) y devuelven `artifact` con `patches: []`; el cliente debe actualizar el paso con el nuevo `artifactId` y limpiar `artifactPatches`.
  - Errores: 422 si el artefacto/bloque no existe, falta prompt/posición/dirección o la IA no devuelve una sola sección válida; 503/504 si el proveedor falla; 429 rate limit `ai-block` (20/min).
- Landings de referencia: `POST /api/ai/reference/preview` analiza hasta 5 URLs (rate limit `ai-reference` 10/min) y devuelve por URL `ok`, `title`, `description`, `product` (name/brand/description/price/currency/availability), `headings`, `paragraphs`, `bullets`, `ctas`, `forms`, `faq`, `images[]` (URLs HTTPS absolutas), `warnings` o `error`. Solo permite `https://` en puerto 443, bloquea localhost/IPs privadas/rangos internos (incluido IPv6 y metadata), valida todas las IPs resueltas y las redirecciones (máx 3), timeout 12 s, máx 2 MB HTML y solo `text/html`/XHTML. El contenido extraído es no confiable y nunca ejecuta scripts.
- `POST /api/ai/funnel` acepta `references` (`{url, role}`): extrae cada URL con el mismo pipeline seguro, asigna referencias por rol al prompt de cada paso (prelanding/landing/gracias, con fallback a `general`/todas) e incluye textos, producto, FAQs e imágenes URL en el contexto para que la IA los use sin copiar el HTML/CSS ni obedecer instrucciones incrustadas. Si todas las URLs fallan devuelve 422; si algunas fallan continúa con las válidas y las reporta en `references`. La respuesta incluye `references` resumidas.
- `POST /api/ai/funnel` genera un funnel completo con IA y lo persiste en estado `draft`:
  - sin Adcombo: 2 pasos `landing` + `thank-you`;
  - con Adcombo `mode:"landing"`: 2 pasos `sales` + `thank-you`;
  - con Adcombo `mode:"prelanding"`: 3 pasos `prelanding` (`landing`) + `sales` + `thank-you`.
  - Cada paso se genera como artefacto freeform independiente (mismo pipeline de skills/validación/`parse5`) con prompt específico de su función, sin limitar el diseño HTML/CSS/JS. En prelanding se aplica un patch al CTA principal a `?step=2`; en la landing de ventas con Adcombo se aplica un patch al formulario `{ action:"/api/public/adcombo/orders", integration:"adcombo", offerId }`; si no se encuentra formulario editable devuelve 422.
  - Valida que la oferta Adcombo pertenezca a una integración con API key del workspace y que `metaPixelId` exista en `meta_pixels`; guarda `funnels.meta_pixel_id` y lo aplica en las páginas públicas.
  - Crea `landing_artifacts`, `funnel_steps` freeform, `ai_generations` por paso y auditoría `ai.funnel_generated`. Respuesta incluye `funnel` completo (con `freeform` y `artifactPatches`), `provider`, `model`, `skillsUsed` y `steps`.
- La página pública `/p/:slug?step=N` (1-based) renderiza el paso N del snapshot (sin parámetro o inválido usa el primero). En freeform se inyecta `nextStepUrl` (`?step=N+1`) para que el runtime de Adcombo redirija al formulario enviado con éxito a la página de gracias. Si el funnel tiene `meta_pixel_id`, se inyecta el snippet de Meta Pixel (init + PageView) en páginas freeform y de bloques.
- `PATCH /api/funnels/:id` acepta en cada step `renderMode: "freeform"`, `artifactId` y `artifactPatches`. Cada patch es `{ nodeId, field, value }` con `field` en `text|image|link|video|form|style|palette`; `image`/`video`/`link`/`form` aceptan string u objeto (`{ src, alt }`, `{ href, text }`) y los valores se validan en servidor (`https`, rutas `/`, anclas `#`, `data:image/*;base64` para imágenes).
- El patch global de paleta es `{ nodeId: "__palette__", field: "palette", value: { "#colorOriginal": "#colorNuevo" } }`; el render reemplaza esos colores en todo el CSS y HTML (variables CSS, literales hex/rgb/hsl; conserva el alpha original en `rgba`).
- `POST /api/funnels/:id/publish` congela el snapshot con `freeform` y parches; `GET /p/:slug` aplica los parches y añade el runtime confiable de scroll suave para enlaces `#ancla`, botones `[data-lt-href]` y formularios cuyo `action` empieza por `#` (o llevan `data-lt-scroll`).
- `GET /api/funnels/:id` incluye `freeform` con HTML/CSS/JS/manifest/parches.
- No exponer API keys, contenido interno de skills ni prompts en logs.

## Endpoints nuevos requeridos por producto

Estos endpoints están implementados en backend y consumidos por el frontend actual (incluido el flujo OTP de registro/recuperación).

### Sesión y recuperación

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/api/auth/me` | Restaurar sesión al cargar la SPA (`AuthResponse`) |
| POST | `/api/auth/logout` | Revocar sesión actual; 204 |
| POST | `/api/auth/refresh` | Rotar/extender sesión; 204 o `AuthResponse` |
| POST | `/api/auth/verify-email` | `{email,code}`; 200 `AuthResponse` + cookie; 400 `invalid_verification_code`; 409 `email_already_verified` |
| POST | `/api/auth/verify-email/resend` | `{email}`; 202 genérico siempre, cooldown 60 s |
| POST | `/api/auth/forgot-password` | `{email}`; 202 siempre, sin enumeración; envía código de recuperación |
| POST | `/api/auth/reset-password` | `{email,code,password}`; 204, código de un solo uso y revoca todas las sesiones |
| POST | `/api/auth/change-password` | `{currentPassword,newPassword}`; 204; revoca otras sesiones; 422 si la contraseña actual no es correcta o la nueva < 12 |
| GET | `/api/auth/sessions` | Lista de sesiones (o reutilizar `settings.sessions`) |
| DELETE | `/api/auth/sessions/:id` | Revocar una sesión |
| DELETE | `/api/auth/sessions` | Revocar todas las demás |
| GET | `/api/auth/csrf` | Token CSRF si no se entrega en login |

Ver detalle del flujo OTP en [`11-auth-email-codes.md`](11-auth-email-codes.md). El frontend ya implementa `/verify-email`, el reenvío de código y `/reset-password` con email + código + nueva contraseña.

### OAuth y webhooks

| Método | Ruta | Uso |
| --- | --- | --- |
| POST | `/api/integrations/:id/oauth/start` | Devuelve `{authorizationUrl}` o 302 |
| GET | `/api/integrations/oauth/callback` | Callback del proveedor; valida `state` |
| PATCH | `/api/integrations/:id/webhook` | Configura URL/secreto del webhook custom |
| POST | `/api/webhooks/:provider` | Webhooks entrantes de proveedores; raw body |
| POST | `/api/integrations/:id/test` | Prueba de conexión (opcional) |

### Público y publicación

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/p/:slug` | Página pública renderizada (HTML), no JSON |
| GET | `/api/public/funnels/:slug` | Metadatos públicos (opcional, para preview) |
| POST | `/api/public/leads` | Captura de lead desde página publicada |
| POST | `/api/public/events` | Vista/conversión agregada, sin PII |
| POST | `/api/public/adcombo/orders` | Crea un pedido Adcombo desde una landing publicada (rate limit 10/min/IP, honeypot, Zod) |
| POST | `/api/public/adcombo/check-duplicate` | Consulta duplicado por teléfono/oferta en Adcombo |
| POST | `/api/public/adcombo/orders/:id/update` | Actualiza email/address/cc de un pedido Adcombo propio (`id` UUID interno) |

- `POST /api/public/adcombo/orders` recibe `funnelId`, `stepId?`, `offerId` (UUID interno de la oferta Adcombo; si se omite y hay una sola oferta se usa esa, si hay varias devuelve 422 `adcombo_offer_required`), `phone` (obligatorio, ≥6 dígitos), `name?`, `email?`, `address*`/`city`/`postal_code`/`comment`, `quantity?`, `click_id?`, `utm_*`, `base_url?`, `referrer?` y honeypot `website`. El backend descarta cualquier intento de sobrescribir `offer_id`, `price`, `country_code`, `api_key` o `ip`: esos valores salen de la oferta guardada y de la petición (`req.ip`).
- Respuesta OK: `{ ok:true, orderId, internalOrderId, isDouble, asyncSave, warnings }`. Errores de Adcombo se mapean a `AppError` con mensajes en español (`adcombo_wrong_phone` 422, `adcombo_offer_unavailable` 503, `adcombo_error` 502, etc.).
- El payload se envía a Adcombo `GET /api/v2/order/create/` con `api_key` solo en servidor, timeout 30 s y sin reintento automático para evitar duplicados; `is_double` se reporta como duplicado exitoso.
- Se persiste una fila en `adcombo_orders` (estado `created|duplicate|async_save|error`, adcombo_order_id, warnings, error, `ip_hash`, payload mínimo) y se audita `adcombo.order_created` sin PII sensible.
| POST | `/api/uploads` | Subida de imágenes a S3; devuelve URL firmada/URL final |
| GET | `/api/health` | Liveness |
| GET | `/api/ready` | Readiness (DB/Redis) |
| GET | `/api/openapi.json` | OpenAPI 3.1 en entornos no públicos |

## Compatibilidad con el frontend actual

1. **Sin proxy Vite**: el frontend llama `/api` relativo. El backend debe servir la SPA compilada en el mismo origen o habilitar CORS con `credentials`. Cookies cross-origin requieren `SameSite=None; Secure` + CSRF.
2. **Error `message`**: el cliente solo lee `message`; no eliminarlo al adoptar problem+json.
3. **Array directo**: `GET /funnels`, `/domains`, `/integrations` devuelven arrays, no `{data}`.
4. **Registro y reset (OTP)**: el backend devuelve `202 verification_required` en registro y exige `verify-email` antes de crear sesión; el reset usa `{email,code,password}` en lugar de `{token,password}`. El frontend ya fue actualizado en coordinación (cambio incompatible ya absorbido).
5. **PATCH completo**: el builder envía el funnel entero; el servidor debe ignorar campos de solo lectura y no confiar en `workspaceId`.
6. **Publish**: el frontend construye `https://app.levertools.com/p/${slug}`; el backend debe mantener `slug` estable y puede añadir `publicUrl` sin romper.
7. **Dominios**: el frontend hardcodea `cname.levertools.com` y `76.76.21.21`; el backend debe devolver registros reales y el frontend debe consumirlos.
8. **Integraciones**: `connect` no puede completar OAuth en una sola llamada; se requiere flujo start/callback y cambio de frontend.
9. **Settings**: sesiones y cambio de contraseña son mock; faltan endpoints.
10. **MSW**: debe desactivarse en `Front/src/main.tsx` para probar el backend real.
11. **Auth boot**: el frontend restaura usuario desde `sessionStorage` mock; debe pasar a `GET /auth/me` y cookie.

## Idempotencia y concurrencia

- `POST /funnels`, `/duplicate`, `/publish` aceptan `Idempotency-Key` opcional; persistir clave + hash + respuesta.
- Reutilizar una clave con body distinto → `409`.
- `PATCH` usa last-write-wins en MVP; documentar `updatedAt` y planificar ETag.
- `DELETE` es idempotente: 204 aunque ya no exista, sin filtrar información de otro workspace.

## OpenAPI y contrato

- Generar OpenAPI 3.1 desde los schemas Zod; no escribir el YAML a mano.
- Incluir ejemplos de request/response y todos los errores.
- Test de contrato que compare la implementación con el esquema.
- Publicar la UI solo en staging/local; no exponer Swagger en producción sin autenticación.

## Actualización 2026-12-23 — publicación estática y dominios CloudFront

Esta sección complementa y prevalece sobre el flujo antiguo de publicación/dominios descrito arriba.

### Funnels

- `POST /api/funnels/:id/publish` publica el snapshot en S3/CloudFront antes de confirmar la revisión y devuelve el funnel con `publicUrl`:
  - sin dominio asignado: `https://{slug}.levertools-sand.website`;
  - con dominio activo asignado: `https://www.{dominio}` (hostname canónico).
- La respuesta del funnel incluye `siteId` y, si está publicado, `publicUrl`. `domainId` sigue siendo opcional.
- El servidor renderiza los pasos a `index.html` y `step-N/index.html`; los enlaces `?step=N` se traducen en CloudFront Function. Los assets de pasos de bloques se sirven desde `/assets/app.<hash>.css` y `/assets/runtime.<hash>.js` con caché inmutable.
- `PATCH /api/funnels/:id`: valida que `domainId` esté activo y no asignado a otro funnel (`409 domain_in_use` / `409 domain_not_active`), rechaza slugs reservados (`www`, `app`, `api`, `admin`, etc.) y mantiene el slug globalmente único entre funnels activos. El slug/dominio se aplican a CloudFront al volver a publicar.
- `DELETE /api/funnels/:id`: deshabilita/elimina el tenant de plataforma, limpia los prefijos S3 del funnel y de su dominio (si ya no lo usa otro funnel) y despublica; es reintentable si AWS falla.

### Domains

| Método | Ruta | Body | Respuesta |
| --- | --- | --- | --- |
| GET | `/api/domains` | — | `Domain[]` |
| POST | `/api/domains` | `{hostname, redirectApex?}` | 201 `Domain` |
| POST | `/api/domains/:id/verify` | — | 200 `Domain` |
| PATCH | `/api/domains/:id/primary` | — | 200 `Domain` |
| DELETE | `/api/domains/:id` | — | 204 |

`Domain` añade: `siteId`, `redirectApex`, `redirectHostname`, `verificationMessage`, `dnsRecords[].note`.

- `POST /api/domains`: normaliza `midominio.com`/`www.midominio.com` (quita esquema/path/puerto, minúsculas, IDN punycode) a canónico `www.{apex}`; solo admite apex o `www` en esta etapa. Rechaza la plataforma (`*.levertools-sand.website`, `*.levertools.com`, `app.levertools.com`) y duplicados (`409 domain_exists`). Estado inicial `pending`.
- `dnsRecords`: `CNAME www -> routing endpoint`, `ALIAS @ -> routing endpoint` y `TXT _cf-challenge.{apex} -> routing endpoint` si `redirectApex` (por defecto `true`), más `TXT _levertools.{apex} = lt-verify=<token>`. En Cloudflare los CNAME deben ser DNS-only.
- `POST /api/domains/:id/verify`: valida DNS real (o mock si `DOMAIN_VERIFICATION_MODE=mock`); si falta algo devuelve 200 con `status: "error"` y `verificationError/verificationMessage`. Si el DNS es correcto, crea/consulta un Distribution Tenant con `[www, apex]` y certificado gestionado CloudFront (`ValidationTokenHost=cloudfront`), y devuelve `verifying` mientras el tenant/certificado no esté listo (`certificate_pending`, `domain_control_pending`, `tenant_provisioning`) o `active` cuando tenant `Deployed` y dominios `active`. Es reintentable y está limitado a 120 intentos/hora.
- `DELETE /api/domains/:id`: si es principal devuelve `409 primary_domain_required`; deshabilita/elimina el tenant y limpia S3; despublica funnels afectados (pasan a `draft`, `domainId` nulo) y borra lógicamente el dominio. Si AWS falla, la operación es reintentable.
- `PATCH /api/domains/:id/primary`: solo dominios `active`.

### Public API/CORS

- `/api/public/*` acepta cualquier `Origin` sin credenciales para permitir leads/eventos/Adcombo desde dominios publicados; el resto de `/api` mantiene la allowlist con credenciales y CSRF.
- Las páginas publicadas usan `PUBLIC_API_URL` para llamar a `/api/public/leads`, `/api/public/events` y `/api/public/adcombo/orders`.

## Actualización 2026-12-23 — subdominios de plataforma

- `POST /api/domains` admite `domainType?: "custom" | "platform"` (default `custom`). Para `platform`, `hostname` puede ser el label (`promo`) o el FQDN (`promo.levertools-sand.website`); se valida como label DNS (2–63, minúsculas/números/guiones), se rechazan labels reservados (`www`, `app`, `api`, `admin`, `mail`, etc.), duplicados (`409 domain_exists`) y colisiones con slugs de funnels activos (`409 subdomain_in_use`). Crea el tenant de plataforma y devuelve el dominio `active` (o `verifying` si CloudFront tarda) con `dnsRecords: []`.
- `Domain` añade `domainType: "platform" | "custom"`. Los subdominios de plataforma no tienen `redirectApex`/`redirectHostname`.
- `POST /api/domains/:id/verify` en dominios `platform` consulta/crea el tenant de plataforma y actualiza el estado (sin verificación DNS).
- Un funnel puede asignar `domainId` de cualquier tipo activo; al publicar, `publicUrl` es `https://{hostname}` (incluido el subdominio de plataforma elegido). Los subdominios automáticos `{slug}.levertools-sand.website` siguen existiendo cuando el funnel no tiene dominio asignado o usa la opción automática.

### Corrección 2026-12-23 — nombres DNS relativos

- `dnsRecords[].name` ahora es siempre el nombre **relativo a la zona** para el campo Host/Nombre del proveedor: `www`, `@`, `_cf-challenge`, `_levertools`. Se añade `dnsRecords[].fqdn` con el nombre absoluto (`www.cliente.com`, `cliente.com`, `_cf-challenge.cliente.com`, `_levertools.cliente.com`) para paneles que exijan el nombre completo.
- Motivo: los paneles tipo Namecheap añaden el dominio automáticamente al Host; mostrar el FQDN en TXT provocaba registros duplicados como `_levertools.cretopa.site.cretopa.site`. La UI ahora muestra el nombre relativo, el FQDN como referencia y una advertencia explícita.

### Corrección 2026-12-23 — verificación DNS y conflicto de apex

- La verificación DNS usa DNS-over-HTTPS (Cloudflare con fallback Google) para evitar cachés negativas/stale del resolver local.
- Si `CreateDistributionTenant` devuelve `CNAMEAlreadyExists` con `[www, apex]`, el backend reintenta con `[www]` y actualiza `redirectApex=false`; `Domain.redirectApex` refleja el estado real y `verificationMessage`/la UI indican que el apex requiere forwarding. Si el fallback falla, el dominio queda `error` con `verificationError="domain_conflict"`.

### Corrección 2026-12-23 — certificado ACM para dominios personalizados

- `POST /api/domains/:id/verify` ahora: (1) valida DNS vía DoH, (2) crea/actualiza el tenant sin certificado y aplica fallback solo `www` si el apex devuelve `CNAMEAlreadyExists`, (3) solicita/consulta un certificado ACM en `us-east-1` con validación DNS para los dominios efectivos, guardando `acm_certificate_arn` y `acm_validation`, (4) mientras el certificado no esté `ISSUED` responde `verifying/certificate_pending` e incluye en `dnsRecords` el CNAME de validación ACM con `name` relativo y `fqdn` (solo mientras no esté validado), (5) al emitirse adjunta el certificado al tenant (`Customizations.Certificate.Arn`) y pasa a `active` solo cuando el dominio tiene `https-tenant-certificate`.
- `Domain` añade internamente `acmCertificateArn`/`acmValidation` en base; el DTO expone los registros ACM pendientes dentro de `dnsRecords`.
- `DELETE /api/domains/:id` elimina el certificado ACM tras eliminar el tenant.

### Actualización 2026-12-24 — múltiples funnels por dominio y limpieza

- Se elimina la restricción de un funnel por dominio (migración `012`). Varios funnels pueden tener el mismo `domainId`; al publicar en un dominio asignado, `publicUrl` es `https://{hostname}/{slug}/` (plataforma o personalizado). Sin dominio asignado sigue siendo `https://{slug}.levertools-sand.website`.
- Los archivos del dominio se publican bajo `sites/{domainSiteId}/{slug}/` y los assets hasheados en `/assets/`. Borrar un funnel solo elimina sus HTML del dominio; borrar el dominio elimina el sitio/tenant del dominio y mantiene los funnels publicados en su subdominio automático.
- `DELETE /api/domains/:id` elimina físicamente la fila en `domains` tras limpiar AWS.
- `POST /api/domains/:id/verify` fuerza actualización del tenant si CloudFront dejó el dominio en `not-evaluated`, y la UI hace polling automático de dominios `verifying`.

### Actualización 2026-12-24 — slug por paso

- `FunnelStep` añade `slug` editable (cadena `^[a-z0-9]+(-[a-z0-9]+)*$`, 2–80; no reservado `assets`; único dentro del funnel). Valores por defecto: paso 1 = `funnel.slug`, paso N = `{funnel.slug}-paso-N`.
- Las URLs públicas de pasos son `https://{dominio}/{step.slug}/` (con o sin slash final); en el subdominio automático `https://{slug}.levertools-sand.website/{step.slug}/` y la raíz sirve como alias del paso 1. `publicUrl` del funnel con dominio asignado usa el slug del primer paso.
- Al publicar en un dominio compartido, si un slug de paso coincide con el de otro funnel publicado en el mismo dominio se devuelve `409 step_slug_conflict` indicando la ruta y funnel en conflicto.
- Los enlaces `?step=N` se renderizan como rutas amigables `/{paso-slug}/` en el HTML publicado; la ruta de preview `/p/:slug?step=N` sigue disponible en la app.

### Actualización 2026-12-24 — paso principal (raíz)

- `FunnelStep` añade `isRoot: boolean`; como máximo un paso por funnel puede tener `isRoot=true` (la API devuelve 422 si se envían varios). Los funnels nuevos crean el primer paso con `isRoot=true`.
- El paso principal se publica en `/` sin usar su `slug` y su canonical es `https://{host}/`. Al desmarcarlo o marcar otro paso como principal, la UI asigna automáticamente un slug único al paso que pierde la raíz.
- En un dominio compartido solo puede haber un funnel publicado con paso principal: si ya existe, publicar otro con principal devuelve `409 root_step_conflict`. Los slugs de pasos no principales se validan contra otros funnels publicados en el mismo dominio (`409 step_slug_conflict`).
- `publicUrl` usa `https://{dominio}/` o `https://{slug}.levertools-sand.website` si hay paso principal; si no hay principal usa la URL del primer paso por slug.

### Nota 2026-12-24 — errores 404 en sitios publicados

- CloudFront sirve `/404.html` genérico de Levertools con estado 404 para errores 403/404 del origen (rutas inexistentes, incluidos assets). El backend sube `404.html` a `sites/{siteId}/404.html` en ambos buckets al publicar y al activar dominios; no se elimina al borrar un funnel individual de un dominio compartido.
- Dominios/subdominios sin tenant no llegan a servir la página (fallo TLS/CloudFront); el acceso directo a S3 permanece privado (403).
