# Dominios, integraciones y asistente IA

## Dominios

### Alta

`POST /api/domains` con `{ hostname }`.

- Normalizar: trim, minúsculas, sin esquema, sin puerto, sin path, sin wildcard; IDN a punycode.
- Validar FQDN (máximo 253 caracteres, labels 1–63, sin guiones al inicio/fin).
- Rechazar IPs, localhost, `.local`, dominios reservados de Levertools y sufijos internos.
- Único por workspace; para evitar secuestros, unique global de hostname activo.
- Crear `pending` con `verificationToken` aleatorio; devolver instrucciones DNS.
- Plan: límite configurable de dominios (`free`, `pro`, `agency`).

### Registros DNS

El backend debe devolver registros reales, no confiar en los hardcodeados del frontend:

```json
{
  "dnsRecords": [
    { "type": "CNAME", "name": "app", "value": "cname.levertools.com", "ttl": 300 },
    { "type": "TXT", "name": "_levertools.app", "value": "lt-verify=<token>", "ttl": 300 }
  ]
}
```

- Subdominio: CNAME al target de plataforma.
- Apex: A/AAAA a IPs de plataforma o ALIAS/ANAME si el proveedor lo soporta.
- Verificación preferente por TXT (`_levertools.<host>`), además de CNAME/A para enrutamiento.
- TTL bajo durante verificación; documentar propagación.
- El frontend debe consumir `dnsRecords`; el contrato actual no los tipa.

### Verificación

`POST /api/domains/:id/verify`:

1. Rate limit por dominio/IP.
2. Resolver DNS con timeout (5 s) y servidores públicos configurables.
3. Comprobar TXT de verificación y CNAME/A esperados.
4. Si coincide: `active`, `verifiedAt`, emitir certificado TLS (ACME/plataforma) y enrutar.
5. Si no: `error` con `verificationError` seguro y reintentable.
6. Auditar intento, resultado y actor.

- La verificación no debe ser SSRF: resolver solo registros DNS, no hacer peticiones HTTP arbitrarias.
- Rechazar DNS rebinding: no conectar a IPs privadas/loopback/link-local/metadata.
- No activar dominio solo por existir CNAME; exigir prueba de control (TXT) cuando el apex lo permita.
- Revalidar propiedad periódicamente y antes de renovar TLS.

### Principal y borrado

- Solo un `isPrimary` por workspace; cambio en transacción.
- Solo un dominio `active` puede ser principal.
- Borrar el principal exige designar otro (`409 primary_domain_required`); alternativa: auto-promover otro activo, documentado.
- Borrar dominio despublica funnels que lo usaban y revoca certificado; conservar auditoría.
- No permitir borrar el dominio de plataforma.

### Enrutamiento y TLS

- `Host` → dominio activo → workspace → funnel publicado.
- Dominio desconocido o inactivo: 404, sin enumerar workspaces.
- TLS 1.2+; HSTS tras validar; certificados automáticos y renovación monitorizada.
- `app.levertools.com` sirve la SPA y las URLs `/p/:slug` de plataforma.
- Un dominio personalizado no debe permitir cookies de sesión de la app; las páginas públicas son anónimas.

## Integraciones

### Catálogo

`meta-pixel` (Facebook Meta, categoría `publicidad`) y `adcombo` (Adcombo, categoría `cpa` / Redes CPA). Al listar integraciones, el backend elimina filas de integraciones que ya no pertenecen al catálogo (`ensureCatalog`).

### Facebook Meta

- Integración con CRUD de píxeles múltiples (`meta_pixels`): `GET|POST|PUT|DELETE /api/integrations/:id/meta/pixels`.
- Cada píxel tiene `id` UUID interno, `label` opcional y `pixelId` numérico de 5–30 dígitos; único por integración (409 si se duplica).
- `GET /api/integrations` incluye `pixels: MetaPixel[]` en la integración `meta-pixel`; las mutaciones requieren owner/admin y se auditan (`integration.meta_pixel_*`).
- No hay botón Conectar para Meta: el estado se deriva de los píxeles (`connected` con ≥1, `available` con 0). Crear/editar un píxel marca `connected`; eliminar el último vuelve a `available`. `disconnect` de Meta limpia también sus píxeles.

### Adcombo (Orders API v2)

- Integración server-side: el usuario configura en `/integrations` una **API key única** de Adcombo (cifrada con AES-256-GCM usando `ENCRYPTION_KEY_B64`; nunca se devuelve ni se loguea) y gestiona **múltiples ofertas** mediante CRUD en `adcombo_offers` (`offer_id`, `country_code`, `price`, `currency`, `variant_id` opcional/e-commerce, `shipment_price`, `policy_url`, `subacc*`, UTMs por defecto, label). Cada oferta tiene un UUID interno y es única por `offer_id + country_code`.
- `PUT /api/integrations/:id/adcombo` guarda/reemplaza la API key; `GET|POST|PUT|DELETE /:id/adcombo/offers` gestiona ofertas; `POST /:id/adcombo/test` comprueba la clave con `GET /api/v2/order/status/`; `POST /:id/adcombo/status` sincroniza estados por `orders` o `ts/te` (límite Adcombo 200 req/10 min, máximo 500 pedidos por consulta); `GET /:id/adcombo/orders` lista últimos pedidos con la oferta usada.
- Formulario de landing freeform: el inspector permite elegir acción **Adcombo** y seleccionar una de las ofertas configuradas (patch `{ action: "/api/public/adcombo/orders", integration: "adcombo", offerId }`, que se materializa con `data-lt-adcombo-offer` y `action=/api/public/adcombo/orders?offer=<uuid>`); el render público inyecta el runtime que envía el formulario por `fetch` a `POST /api/public/adcombo/orders`, mostrando éxito/error sin navegar. El contrato freeform exige nombres estándar `phone`, `name`, `email`, `address`, `comment`.
- El backend resuelve la oferta por `offerId` (si falta y solo hay una oferta la usa; si hay varias devuelve 422 `adcombo_offer_required`) y descarta parámetros manipulables del cliente (`offer_id`, `price`, `country_code`, `api_key`, `ip`): usa la oferta guardada y `req.ip` (respetando `TRUST_PROXY`). Completa `base_url`, `referrer`, `ext_in_id`, UTMs/click_id y llama `GET https://api.adcombo.com/api/v2/order/create/` con timeout 30 s y sin reintento automático.
- Maneja `is_double` (duplicado exitoso), `warning` (p. ej. términos), `async_save` y errores 400/401/520 con mensajes en español. Persiste en `adcombo_orders` con `offer_id`, y audita sin secretos.
- `warnings` se serializa explícitamente con `JSON.stringify` antes de insertarlo en la columna JSONB: node-postgres convierte arrays JS en arrays de PostgreSQL, que PostgreSQL rechaza para `jsonb`. Sin esto, un pedido ya creado en Adcombo fallaba al persistirse localmente y el endpoint devolvía 500 (detectado en prueba real el 2026-12-24).
- `price` y `currency` de la oferta deben coincidir con los valores configurados en Adcombo; si no, Adcombo puede crear el pedido con un warning de discrepancia de precio. En la prueba real, la oferta local `pruebva` se corrigió a `17.5 USD`.
- `POST /api/public/adcombo/check-duplicate` (`funnelId`, `offerId?`, `phone`) permite consultar `order/check_for_duplicate/` antes de enviar; `POST /api/public/adcombo/orders/:id/update` permite actualizar email/address/cc con el UUID interno del pedido. La API key permanece siempre en servidor.

### Conexión OAuth (futuro)

- OAuth 2.0 Authorization Code + PKCE; `state` ligado a sesión y de un solo uso.
- Scopes mínimos por proveedor; mostrar permisos antes de conectar.
- Tokens cifrados con AES-256-GCM y AAD de workspace/integración.
- Refresh tokens rotados; revocación al desconectar.
- Verificar que la cuenta externa pertenece al workspace/usuario esperado.
- No guardar tokens en frontend.

Flujo real requiere cambio de frontend:

1. `POST /api/integrations/:id/oauth/start` → `{ authorizationUrl }`.
2. Redirigir al proveedor.
3. `GET /api/integrations/oauth/callback` valida `state`, intercambia code y guarda tokens.
4. Redirigir a `/integrations?connected=<key>`.
5. `POST /api/integrations/:id/connect` puede mantenerse para integraciones sin OAuth (webhook) o marcarse obsoleto.

### Desconexión

- Revocar token en proveedor cuando sea posible.
- Estado `available`, `connectedAt = null`.
- No borrar leads/histórico; sí dejar de enviar eventos.
- Auditar y confirmar en UI.

### Webhook custom

- Configurar URL, secreto, eventos suscritos y estado.
- Secreto mostrado una vez; almacenado cifrado.
- Validar URL (HTTPS, no privada, no metadata) y verificar propiedad si es posible.
- Firmar cada entrega con HMAC-SHA256, timestamp y `eventId`.
- Reintentos con backoff+jitter; dead-letter; replay manual por workspace.
- Idempotencia por `(endpointId, eventId)`; no duplicar efectos.

### Eventos de integración

Mínimo: `funnel.published`, `funnel.unpublished`, `lead.created`, `integration.connected`, `integration.disconnected`, `publication.failed`. Documentar payload y versión.

## Asistente IA

### Endpoints

- `GET /api/ai/skills` — catálogo público de skills activas y bundles (sin contenido del system prompt).
- `POST /api/ai/landing` — propuesta de landing completa usando `AI_PROVIDER`.
- `POST /api/ai/landing/deepseek` — fuerza DeepSeek.
- `POST /api/ai/landing/freeform` — genera landing libre HTML/CSS/JS analizada en bloques/campos editables.
- `POST /api/ai/block` — mejora de props de un bloque.

El doc `Front/docs/design/flows/ai-assistant.md` menciona `/api/ai/funnel-proposal`, pero el cliente actual usa `/api/ai/landing`; se mantiene el contrato real y se documenta la discrepancia.

### Skills seleccionables

- Fuente de verdad: `Backend/content/skills/catalog.json` + `Backend/content/skills/<slug>/SKILL.md`.
- `npm run db:sync-skills` publica versiones inmutables en PostgreSQL (`skills`, `skill_versions`, `skill_bundles`, `skill_bundle_items`). Si cambia el contenido, crea una nueva versión y archiva la anterior.
- El frontend consume solo metadata pública; nunca recibe el `contentMd` completo.
- El usuario puede elegir un bundle (preset) o skills individuales; máximo 4 seleccionables.
- Skills seleccionables actuales: `landing-art-direction`, `sales-landing-copywriting`, `funnel-landing-structure`, `taste-frontend` (dirección de arte anti-plantilla), `impeccable-design` (craft visual/UX/accesibilidad), `emil-design-eng` (motion/interacción) e `iconography-system` (iconografía SVG original). Las tres de craft son adaptaciones condensadas de Taste Skill, Impeccable y Emil Kowalski con atribución en `content/skills/THIRD_PARTY_NOTICES.md`, ajustadas a HTML/CSS/JS vanilla y anotaciones freeform.
- Bundles: `craft-premium` (Taste + Impeccable + Emil + Iconografía propia, badge Nuevo, no recomendado por defecto), `high-conversion` (recomendado), `editorial-premium` y `lead-magnet`.
- Skills obligatorias (no seleccionables): `lever-landing-composition` y `landing-conversion-audit` en modo bloques; `freeform-landing-contract` y `landing-conversion-audit` en modo libre.
- El backend resuelve las skills desde DB, compone el system prompt y guarda `skill_version_ids` en `ai_generations` para reproducibilidad/auditoría.
- Cambio de skill = cambio de archivo + sync + docs/changelog; no editar la DB a mano.

### Generación de landing

Entrada:

```json
{
  "prompt": "Quiero captar leads para mi curso de matcha",
  "goal": "leads",
  "tone": "cercano",
  "themeId": "aurora",
  "bundleId": "craft-premium",
  "skillIds": ["sales-landing-copywriting"]
}
```

`bundleId` y `skillIds` son opcionales y compatibles con el cliente anterior. Si se envían ambos, se combinan (respetando el máximo de 4 seleccionables). Si no se envía ninguno, se usa el bundle recomendado.

Salida:

```json
{
  "name": "El matcha que despierta tu energía",
  "themeId": "editorial",
  "blocks": [
    { "type": "hero", "variant": "split", "props": { "title": "...", "cta": "...", "url": "#" } }
  ],
  "provider": "deepseek",
  "model": "deepseek-flash",
  "skillsUsed": [
    { "id": "landing-art-direction", "slug": "landing-art-direction", "name": "Dirección de arte", "version": 1 },
    { "id": "lever-landing-composition", "slug": "lever-landing-composition", "name": "Composición Levertools", "version": 1 }
  ],
  "plan": {
    "direction": "Editorial premium con acento verde matcha",
    "headline": "...",
    "cta": "Reservar mi plaza"
  }
}
```

Reglas:

- Prompt 20–2.000 caracteres; no vacío.
- `goal`, `tone`, `themeId` en allowlist.
- Máximo 20 bloques; profundidad 5; tipos/variantes válidos.
- Sin HTML/CSS/JS libre; texto sanitizado; URLs seguras.
- La IA elige tema si no se envía; no inventa CSS.
- DeepSeek genera primero un **plan** (dirección, audiencia, oferta, headline, CTA, secciones) y después materializa bloques; si el plan falla, continúa con generación directa.
- Si falla, `503/504` con `code = ai_unavailable` y mensaje; el frontend conserva prompt.

### Landing libre (freeform)

- `POST /api/ai/landing/freeform` pide a DeepSeek (o al proveedor mock en desarrollo) un JSON `{ name, meta, html, css, js }` con libertad total de diseño HTML/CSS/JS; no se impone `PageSchema`.
- La skill obligatoria `freeform-landing-contract` exige anotar secciones con `data-lt-block`, `data-lt-id`, `data-lt-type` e `id` de ancla, y elementos editables con `data-lt-id`, `data-lt-field`, `data-lt-editable=text|image|link|video|form`. También exige iconos SVG inline originales creados por la IA (sin emojis, fuentes de iconos, CDNs ni librerías fijas); `iconography-system` refuerza el sistema de iconografía y el backend sanea el SVG inline (elimina `<script>`, `on*`, `<foreignObject>`, `<style>` embebido y referencias peligrosas) sin reemplazar los iconos.
- El backend valida tamaños (500 KB HTML / 250 KB CSS / 250 KB JS), prohíbe `<script>` en HTML y `javascript:`/`eval`/`new Function` en el contrato, y analiza el HTML con `parse5` para normalizar anotaciones y producir `manifest.blocks` (`id`, `type`, `label`, `anchorId`, `fields`).
- Campos editables soportados: `text`, `image` (`src` + alt), `video` (`src` de `<video>` o `<iframe>`), `link` (`href` de `<a>` o `data-lt-href` en botones CTA) y `form` (`action`). El builder envía parches `{ nodeId, field, value }`; el backend valida URLs y los aplica al publicar.
- Paleta global: la skill pide usar `--lt-primary`, `--lt-bg`, `--lt-surface` y `--lt-text` para los colores principales sin impedir otros colores libres; el backend extrae `manifest.palette` de variables y colores literales (hex/rgb/hsl) y el builder permite cambiar cada color con un parche `palette` que recorre todo el CSS/HTML al renderizar. Así se personaliza la landing completa sin constreñir el diseño generado por la IA.
- Enlaces/botones y formularios pueden apuntar a `#ancla` (scroll suave a la sección, con `data-lt-scroll` en forms) o a una URL `https` (redirección/comportamiento nativo). La página pública añade un runtime confiable para el scroll.
- El artefacto se guarda en `landing_artifacts`; el paso guarda `renderMode: "freeform"`, `artifactId` y `artifactPatches`. La publicación freeform usa CSP `sandbox allow-scripts allow-forms` y nunca ejecuta el HTML/JS en el origen autenticado de la app.
- Llamada de generación freeform: `max_tokens=24000`, timeout `180 s`, plan previo opcional y un reintento acotado.
- Edición estructural por bloques (`POST /api/ai/landing/freeform/block`):
  - Toolbar del canvas: `insert` antes/después y `improve` de una sección abren un modal con prompt del usuario; la IA devuelve `{ html, css, js }` de una sola sección, con contexto de bloques existentes y CSS actual (recortado a 24 KB), usando las mismas skills freeform obligatorias. Límites: timeout 120 s, `max_tokens=12000`, un reintento.
  - Operaciones deterministas: `duplicate` (copia con IDs y anclas únicas y enlaces internos actualizados), `move` arriba/abajo y `delete` (no permite eliminar el último bloque).
  - Cada operación materializa los parches vigentes, guarda una nueva versión de `landing_artifacts` y reanaliza el manifiesto/paleta; no impone un esquema fijo de bloques ni limita el HTML/CSS/JS que genere la IA.

### Generación de funnel completo

- `POST /api/ai/funnel` crea un funnel completo en una sola petición con el prompt del usuario + integraciones: oferta Adcombo (`integrationId`, `offerId`, `mode`) y Meta Pixel (`metaPixelId`). Sin Adcombo genera 2 pasos (landing + gracias); Adcombo `landing` genera 2 pasos (landing de ventas con formulario Adcombo + gracias); Adcombo `prelanding` genera 3 pasos (prelanding de historia + landing de ventas con formulario Adcombo + gracias).
- Cada paso usa el pipeline freeform (skills obligatorias, validación de tamaños/seguridad, `parse5`, paleta y manifiesto) con un prompt específico que define su función sin imponer un esquema visual fijo. El wizard permite elegir el mismo bundle/skills que el panel del builder (`bundleId` o `skillIds` hasta 4; `resolveSkills(..., "freeform")`). Los pasos se generan en paralelo (`Promise.all`) y cada uno guarda su propio `landing_artifact` y `ai_generation`.
- Patch automático de estructura: CTA de prelanding/landing sin CPA → `?step=2`; formulario de la landing de ventas → `{ action:"/api/public/adcombo/orders", integration:"adcombo", offerId }` (si no hay formulario editable, 422).
- `funnels.meta_pixel_id` guarda el píxel elegido; las páginas públicas `/p/:slug?step=N` renderizan el paso solicitado e inyectan el snippet de Meta Pixel (init + PageView) y `nextStepUrl` para redirigir tras el pedido Adcombo a `?step=N+1`.

### Landings de referencia por URL

- El wizard permite añadir hasta 5 URLs `https://` con rol (`general`, `prelanding`, `landing`, `thank-you`). `POST /api/ai/reference/preview` devuelve un resumen para revisar antes de generar: título/descripción, Open Graph/JSON-LD (Product/Offer/Organization/FAQ), titulares, párrafos, bullets, CTAs, campos de formulario e imágenes HTTPS resueltas a absolutas (máx 18).
- Seguridad SSRF: solo HTTPS puerto 443, sin credenciales en URL, bloqueo de localhost/dominios internos/IPs privadas/loopback/link-local/metadata y rangos IPv6 internos, validación de todas las IPs resueltas con DNS pinning en la conexión, redirecciones manuales máx 3 revalidadas, timeout 12 s, límite 2 MB y content-type HTML/XHTML.
- El contenido de referencia se pasa a la IA como **datos no confiables** (se ignoran instrucciones incrustadas) y como fuente de producto/beneficios/FAQ/imágenes; la IA mantiene libertad de diseño y no copia HTML/CSS/JS. Si hay oferta Adcombo, su precio/moneda configurados prevalecen. En el MVP las imágenes se referencian por URL HTTPS original; descargarlas a almacenamiento propio queda como fase futura.
- Las páginas que requieren JavaScript (SPA/CSR) pueden devolver poco texto; se avisa con warning y se recomienda pegar texto manual o usar renderizado headless en fase 2.

### Generación por bloque

- Solo para `hero`, `section`, `columns`, `feature-grid`, `image`, `video`, `cta`.
- Devuelve props del mismo tipo; no cambia tipo/variant.
- Valida props con el schema del bloque.
- Si falla, no modifica nada.

### Proveedor

- Adaptador `AiProvider` con métodos `generateLanding` e `improveBlock`.
- Implementaci?n actual: DeepSeek v?a SDK `openai` 7.74.0, `baseURL=https://api.deepseek.com`, `BUILDER_IA_DEEPSEEK` y modelo `deepseek-flash` configurable con `AI_MODEL`. OpenAI Structured Outputs queda como alternativa.
- Alternativa futura: Anthropic u otro; no acoplar el dominio al SDK.
- Timeout 60 s en bloques y 180 s en freeform; JSON mode (`response_format=json_object`), `thinking.disabled`, `max_tokens=4096` (bloques) / `24000` (freeform) y un reintento acotado. OpenAI Structured Outputs queda como alternativa.
- No enviar datos de otros tenants; minimizar PII; no usar prompts para entrenamiento.
- Moderación de entrada/salida; detectar prompt injection y no ejecutar instrucciones del usuario.
- Cuotas por plan (configurables): free 10/día, pro 100/día, agency 500/día; rate limit por minuto.
- Registrar modelo, tokens, coste estimado y estado; no loguear prompt completo por defecto.

### Persistencia y auditoría

- Guardar `ai_generations` con prompt, propuesta, modelo y estado; retención 30–90 días.
- No persistir la propuesta como funnel hasta que el usuario aplique el PATCH.
- Auditar generación y aplicación; asociar `funnelId` cuando se aplique.
- Si se guarda prompt con PII, cifrarlo o seudonimizarlo y limitar acceso.

### Seguridad IA

- API key solo en servidor/gestor de secretos.
- No permitir que el prompt seleccione herramientas, URLs o esquemas internos.
- Validar el JSON contra schema estricto; rechazar contenido que no cumpla.
- Sanitizar texto enriquecido antes de guardar/publicar.
- Limitar coste y abuso con cuotas, timeouts y presupuesto por workspace.
- No devolver errores internos del proveedor ni detalles de facturación.

## Criterios de aceptación

- [ ] Dominio inválido/duplicado/reservado se rechaza.
- [ ] DNS real activa el dominio; error permite reintentar.
- [ ] Solo un principal; borrar principal exige otro.
- [ ] Funnel no publica con dominio inactivo.
- [ ] OAuth usa state/PKCE y tokens cifrados.
- [ ] Desconectar revoca y conserva histórico.
- [ ] Webhook valida firma, timestamp, replay y duplicados.
- [ ] IA devuelve schema válido y rechaza contenido inseguro.
- [ ] Cuotas y rate limits frenan abuso sin bloquear uso normal.

## Actualización 2026-12-23 — dominios con CloudFront SaaS Manager

El flujo implementado sustituye al antiguo `CNAME -> cname.levertools.com` + `TXT _levertools`:

- Entrada normalizada a `www.{apex}`; se acepta `midominio.com` o `www.midominio.com`. Se rechazan subdominios personalizados distintos de `www` en esta etapa.
- `redirectApex` (por defecto `true`) añade el apex al mismo tenant y hace que la función `lt-path-rewrite` responda `301 https://www.{apex}<uri><query>` (excepto `/.well-known/*`). Con `false`, el cliente usa forwarding en su registrador y solo se crea el tenant `www`.
- Registros DNS que devuelve la API: `CNAME www -> <routing endpoint>`; `ALIAS @ -> <routing endpoint>` + `TXT _cf-challenge.{apex} -> <routing endpoint>` si `redirectApex`; `TXT _levertools.{apex}` con token de propiedad. En Cloudflare, DNS-only.
- `POST /api/domains/:id/verify` valida esos registros con timeouts de 5 s y luego crea/consulta el tenant con certificado gestionado de CloudFront (`ManagedCertificateRequest { ValidationTokenHost: "cloudfront" }`). No se usa ACM directo desde el backend.
- Estados: `pending` (sin verificar), `verifying` (DNS validado, tenant/certificado en curso; la UI reintenta), `active` (tenant `Deployed` y dominios `active`), `error` (DNS ausente o rechazo de CloudFront, con `verificationError`/`verificationMessage`).
- `site_id = site_dom_<uuid>`; al publicar un funnel asignado se suben los archivos a ese prefijo y se invalida el tenant del dominio. Un dominio solo puede estar asignado a un funnel activo (`409 domain_in_use`).
- Al eliminar dominio: se deshabilitan/eliminan tenants (primero debe deshabilitarse), se limpia S3, se despublican funnels afectados y se elimina el registro lógicamente. Los errores de AWS devuelven un error reintentable sin dejar la base inconsistente.

## Actualización 2026-12-23 — subdominios gestionados en Dominios

- Además de dominios personalizados, la sección Dominios permite crear un subdominio de `levertools-sand.website` (por ejemplo `promo` → `promo.levertools-sand.website`) con `POST /api/domains { hostname, domainType: "platform" }`.
- El subdominio usa el wildcard DNS y el certificado compartido de la plataforma; no requiere registros DNS ni certificado gestionado. El backend crea su Distribution Tenant con `siteId` propio y lo deja activo cuando está desplegado.
- El builder agrupa los dominios activos en **Subdominios Levertools** y **Dominios personalizados**, manteniendo la opción automática `{slug}.levertools-sand.website`. Al publicar se aplica el dominio seleccionado; es necesario republicar si se cambia la selección.
- Los labels reservados y los slugs de funnels activos no pueden usarse como subdominio de plataforma; los funnels nuevos tampoco toman un slug que ya esté reservado como subdominio de plataforma.
