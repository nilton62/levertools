# 18 — Integración de publicación estática y dominios personalizados (backend + frontend)

- **Fecha**: 2026-12-23
- **Alcance**: integración local del backend con S3 + CloudFront SaaS Manager, migración de datos, adaptación del frontend (builder y dominios) y validación real contra AWS en la cuenta `024902988681`.
- **Estado**: implementado y validado en local/Docker con AWS real para subdominios de plataforma. Flujo de dominio personalizado validado con proveedor mock y pruebas de integración; su validación real requiere un dominio de cliente con DNS accesible.

## Cambios implementados

### Backend

- **Migración `008_publishing_sites`** (`src/db/publishing-schema.ts`):
  - `domains`: `site_id` único, `apex_hostname`, `redirect_apex`, `cf_tenant_id`, `error_message`.
  - `funnels`: `site_id` único, `cf_tenant_id`, `cf_tenant_name`.
  - `funnel_publications`: `published_manifest` JSONB.
  - Índices: slug global único para funnels activos (`funnels_active_slug_uq`) y un funnel activo por dominio (`funnels_domain_uq`).
- **Publicador** (`src/modules/publishing/`):
  - `provider.ts` / `mock-provider.ts` / `aws-provider.ts`: abstracción S3 y CloudFront SaaS Manager; implementación AWS con AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/client-cloudfront`), reintentos de espera a `Deployed`, deshabilitar→eliminar tenants e invalidaciones por tenant.
  - `render.ts`: renderer de bloques con assets externos hasheados (`/assets/app.<hash>.css`, `/assets/runtime.<hash>.js`), runtime de leads/eventos, canonical, Meta Pixel, saneamiento y formularios con `PUBLIC_API_URL`.
  - `service.ts`: construcción de sitios por `siteId`, publicación en tenant de plataforma y tenant de dominio, manifiesto, limpieza de archivos obsoletos, validación DNS real (TXT `_levertools.<apex>`, CNAME `www` al routing endpoint, TXT `_cf-challenge.<apex>` + resolución apex para ALIAS), aprovisionamiento de tenant con certificado gestionado CloudFront y resolución de estados de dominio.
- **Endpoints**:
  - `POST /api/funnels/:id/publish`: renderiza y publica en S3/CloudFront antes de confirmar la revisión; devuelve `publicUrl` real (`https://{slug}.levertools-sand.website` o `https://www.cliente.com`); la invalidación usa rutas HTML del tenant.
  - `GET /api/funnels`/`:id`: incluyen `siteId` y `publicUrl` cuando está publicado.
  - `POST /api/domains`: normaliza a `www.<apex>`, guarda `apex_hostname`/`redirect_apex`/`site_id`, devuelve registros DNS CloudFront (`CNAME`, `ALIAS`, `TXT _cf-challenge`, `TXT _levertools`).
  - `POST /api/domains/:id/verify`: verifica DNS, crea/consulta tenant con `ManagedCertificateRequest { ValidationTokenHost: "cloudfront" }` y pasa a `active` solo cuando tenant `Deployed` y dominios `active`.
  - `DELETE /api/domains/:id` y `DELETE /api/funnels/:id`: limpian tenants (deshabilitar + eliminar) y prefijos S3; borrar dominio despublica funnels afectados y elimina su tenant de plataforma.
  - `PATCH /api/funnels/:id`: valida dominio activo y libre (un funnel por dominio), impide slugs reservados, mantiene unicidad global de slug.
- **CORS/seguridad**: `/api/public/*` acepta orígenes de tenants publicados (sin credenciales); el resto mantiene allowlist con credenciales. Formularios estáticos envían a `{PUBLIC_API_URL}/api/public/...`.
- **Configuración**: `PUBLISH_DRIVER`, `PUBLIC_API_URL`, `AWS_REGION`, `S3_FUNNELS_BUCKET`, `S3_ASSETS_BUCKET`, `CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID`, `CLOUDFRONT_CONNECTION_GROUP_ID`, `CLOUDFRONT_ROUTING_ENDPOINT`, `CLOUDFRONT_PLATFORM_DOMAIN`; `DOMAIN_VERIFICATION_MODE=dns` para verificación real. En local las credenciales pueden venir de `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` o `ACCES_KEY`/`KEY_SECRET`; en EC2 se usará instance profile.
- **Dependencias**: `@aws-sdk/client-s3@3.1196.0` y `@aws-sdk/client-cloudfront@3.1196.0` añadidas a `package.json`/`package-lock.json`.
- **CloudFront Function `lt-path-rewrite`**: añade traducción de `?step=N` a `/step-N/index.html` (desplegada en `LIVE` con Terraform; plan final sin drift).

### Frontend (`../Front`)

- **Builder**:
  - Selector de dominio de publicación (subdominio Levertools o dominio activo) con enlace a Dominios.
  - Al publicar se guarda primero el funnel (payload sin `status` para permitir republicar) y luego se llama a `publish`; se muestra el error real del backend.
  - Modal de publicación con URL real y enlace “Abrir landing”.
- **Dominios**:
  - Alta con opción `Redirigir apex → www (301)`; normalización indicada en UI (`midominio.com`/`www.midominio.com`).
  - Tabla con `www` canónico, apex → 301 y acción para ver registros DNS.
  - Modal DNS con registros reales, notas por registro, copia de valores, estados `pending`/`verifying`/`error`/`active`, mensajes de error y auto-actualización del estado mientras `verifying`.
- Tipos/cliente actualizados (`Domain.siteId`, `redirectApex`, `redirectHostname`, `verificationMessage`, `dnsRecords[].note`; `Funnel.siteId`/`publicUrl`; `publish` devuelve `publicUrl`; `domains.create(hostname, redirectApex)`).

## Evidencia de validación

- `Backend`: `npm run typecheck`, `npm run lint`, `npm test` → **20 tests pasan** (16 existentes + 4 nuevos de publicación estática, dominios y subdominios de plataforma).
- `Frontend`: `npm run build` (incluye `tsc --noEmit` + Vite) → OK.
- **Docker local**: `docker compose up -d --build api` reconstruyó la imagen; contenedor `healthy`; `/api/health` → `{"status":"ok"}`; `PUBLISH_DRIVER=aws`, S3/CloudFront configurados desde `.env.docker` (credenciales locales fuera de git).
- **AWS real (subdominio de plataforma)** ejecutado contra el backend local en Docker:
  - `POST /api/funnels` (template 3 pasos) → `POST /publish` **200 en 28.7 s**; `publicUrl=https://qa-real-<ts>.levertools-sand.website`.
  - `GET /` → `200`, HTML correcto con cabeceras de seguridad.
  - `GET /?step=2` → `200` con contenido del paso 2 (función CloudFront traduciendo query a `/step-2/index.html`); `GET /step-2/` → `200`.
  - Assets: `GET /assets/app.<hash>.css` y `runtime.<hash>.js` → `200`, `text/css`/`application/javascript`, `Cache-Control: public, max-age=31536000, immutable`.
  - Republicación con título v2: `PATCH` 200, `POST /publish` **200 en ~1.0 s**, `GET /` mostró v2 en la primera comprobación (`x-cache: Miss from cloudfront` tras invalidación).
  - Preflight CORS `OPTIONS /api/public/leads` con `Origin` del tenant → `204` y `Access-Control-Allow-Origin` del tenant.
  - Eliminación vía API (`DELETE /api/funnels/:id`) → `204` en ~35.5 s (deshabilitar + eliminar tenant + limpiar S3). Verificado después: `list-distribution-tenants` vacío y 0 objetos bajo `sites/` en ambos buckets.
  - La prueba se repitió sobre la imagen Docker final reconstruida (sin `@aws-sdk/client-acm`): publish 34.4 s, republicación 0.9 s, v2 visible en la primera comprobación, preflight CORS 204 y limpieza 35.7 s; estado final de AWS sin tenants ni objetos de prueba.
  - `terraform plan -detailed-exitcode` final → **No changes**; función `lt-path-rewrite` en `LIVE` = `DEPLOYED`.
- **Dominios personalizados**: 3 tests de integración con proveedor mock cubren normalización, registros DNS, conflicto de dominio, verificación → tenant con `[www, apex]`, publicación en el `site_id` del dominio con canonical `https://www...`, `redirectApex=false` (solo tenant `www`), borrado con limpieza de tenant/archivos y despublicación del funnel. El flujo real con un dominio de cliente (DNS, certificado gestionado, apex 301) queda pendiente de un dominio de prueba accesible.

## Pendiente / riesgos residuales

- Validar en real un dominio personalizado completo (CNAME `www`, ALIAS/ANEXO/TXT apex, emisión de certificado gestionado y 301 apex→www) cuando haya un dominio de cliente disponible.
- En local, los formularios de una landing servida por HTTPS en CloudFront no pueden enviar al API en `http://localhost:3000` por mixed content; en producción usar `PUBLIC_API_URL=https://api.levertools.com` una vez desplegada la EC2.
- Fase 3B (EC2/IAM del backend, Cloudflare Pages/DNS `app`/`api`) sigue pendiente de permisos IAM/EC2 y accesos DNS.
- `npm audit --omit=dev` reporta 1 vulnerabilidad alta preexistente en `parse5` (no introducida por estos cambios); evaluar actualización controlada.

## Actualización 2026-12-23 — subdominios de plataforma desde Dominios

- Migración `009_platform_subdomains`: `domains.domain_type` (`platform`/`custom`, default `custom`), backfill de hostnames `*.levertools-sand.website` existentes.
- `POST /api/domains` acepta `domainType: "platform"` (y `hostname` como label o FQDN `label.levertools-sand.website`). Crea el registro con `site_id` propio, tenant de plataforma (sin certificado gestionado, hereda el wildcard) y lo deja `active` cuando CloudFront está `Deployed`. Rechaza labels reservados, duplicados y labels que colisionan con el slug de un funnel activo; `uniqueSlug` también evita labels de subdominios de plataforma existentes.
- `POST /api/domains/:id/verify` para `domainType=platform` no exige DNS: consulta/crea el tenant de plataforma y devuelve `active` o `verifying`.
- `Domain` incluye `domainType`; los subdominios de plataforma devuelven `dnsRecords: []` y no tienen redirección apex.
- Publicación: un funnel puede tener asignado un `domainId` de tipo `platform` o `custom`; al publicar en un subdominio de plataforma se sube el sitio a su `site_id`, se sirve en `https://label.levertools-sand.website` con canonical correcto y se invalida su tenant. La opción automática del builder sigue siendo `https://{slug}.levertools-sand.website`.
- Frontend: Domains añade botón/modal **Crear subdominio** (label + sufijo `.levertools-sand.website`), modal de estado sin tabla DNS, y el selector del builder agrupa **Subdominios Levertools** y **Dominios personalizados** además de la opción automática.
- **Validación real AWS**: creación de `qa-sub-<ts>.levertools-sand.website` → 201 `active` en 38.4 s; funnel asignado publicado → 200 en 34.8 s con `publicUrl=https://qa-sub-<ts>.levertools-sand.website`; `GET /` 200 con canonical correcto y contenido; eliminación de dominio 204 (dos tenants deshabilitados/eliminados + S3) en 67.1 s y funnel 204 en 0.7 s. Recursos QA eliminados; verificado que no queda el tenant QA (el tenant activo de pruebas del usuario en el workspace demo no se tocó).
- Tests: **20 integración pasan** (nuevo test de creación de subdominio, colisión de slug, publicación en el subdominio y limpieza); `typecheck`, `lint` y build frontend OK; Docker reconstruido y healthy.

### Corrección 2026-12-23 — instrucciones DNS relativas

- Detectado en un dominio real (`www.cretopa.site`): el usuario copió el nombre completo de los TXT (`_levertools.cretopa.site` y `_cf-challenge.cretopa.site`) en el campo Host de Namecheap, que añade el dominio, creando `_levertools.cretopa.site.cretopa.site` y `_cf-challenge.cretopa.site.cretopa.site`. El backend respondía correctamente `dns_not_found` (faltaba el TXT en el nombre real).
- `domainDnsRecords` devuelve ahora `name` relativo a la zona (`www`, `@`, `_cf-challenge`, `_levertools`) y `fqdn` absoluto. La UI de Dominios muestra el host relativo con botón de copia, el FQDN como referencia y una nota para no duplicar el dominio. Tests actualizados; sin cambios en la verificación DNS del backend (sigue consultando los nombres absolutos correctos).

### Corrección 2026-12-23 — verificación DNS con DoH y fallback de apex

- **Caché DNS local**: tras corregir los TXT en Namecheap, el resolver del sistema/ISP seguía devolviendo NXDOMAIN/registros antiguos mientras Cloudflare DoH ya devolvía los correctos. `verifyDomainDns` ahora consulta DNS-over-HTTPS (Cloudflare `cloudflare-dns.com/dns-query` y fallback Google `dns.google/resolve`, timeout 5 s) para TXT/CNAME/A/AAAA, con fallback al resolver del sistema solo si ambos DoH fallan.
- **Conflicto de apex**: al verificar `www.cretopa.site` con apex incluido, CloudFront devolvió `CNAMEAlreadyExists` porque `cretopa.site` estaba asociado a otro recurso de CloudFront (fuera de esta cuenta; el apex apuntaba a una distribución con certificado expirado). El backend ahora reintenta automáticamente con un tenant solo para `www`, marca `redirect_apex=false` y deja el dominio activo; la UI avisa que el apex debe redirigirse mediante forwarding del registrador. Si el conflicto es con `www` (o el fallback también falla), devuelve `error_code=domain_conflict` con mensaje específico.
- **Validación real**: `POST /api/domains/:id/verify` para `www.cretopa.site` pasó de `error` a `verifying` (redirectApex=false, tenant www-only) y luego `active` en ~10 s con certificado gestionado de CloudFront; `https://www.cretopa.site` responde con TLS válido. El tenant `lt-dom-89f52605...` quedó `Deployed`.
- El apex `cretopa.site` sigue asociado a un recurso CloudFront ajeno a esta cuenta; para tener 301 en CloudFront habría que liberar/reclamar ese dominio (otra cuenta/AWS Support) o usar forwarding en Namecheap hacia `https://www.cretopa.site`.

### Corrección 2026-12-23 — certificado ACM propio para dominios personalizados

- Se comprobó que `ManagedCertificateRequest` de CloudFront no emitía certificado para el tenant de `www.cretopa.site` (la API respondía 200 pero el tenant quedaba `http-only-no-covering-certificate` y sin certificado en ACM). Se cambió el flujo al patrón fiable con **ACM propio en `us-east-1`**:
  - `POST/verify` asegura primero el tenant sin certificado (detecta `CNAMEAlreadyExists` del apex y hace fallback a solo `www`), luego solicita `RequestCertificate` con validación DNS para los dominios efectivos y guarda `acm_certificate_arn` + `acm_validation` (migración `010_custom_domain_acm`).
  - Mientras el certificado está `PENDING_VALIDATION`, el dominio queda `verifying` con `certificate_pending` y `dnsRecords` incluye el CNAME de validación ACM (nombre relativo + FQDN). Cuando ACM pasa a `ISSUED`, el backend actualiza el tenant con `Customizations.Certificate.Arn` y solo marca `active` cuando el dominio tiene `https-tenant-certificate`.
  - `DELETE /api/domains/:id` elimina también el certificado ACM tras borrar el tenant (best effort).
  - Dependencia reañadida: `@aws-sdk/client-acm@3.1196.0`.
- Estado real de `www.cretopa.site`: tenant `lt-dom-89f52605...` creado y desplegado, fallback a `www` por conflicto de apex en otra cuenta (`redirectApex=false`), certificado ACM `PENDING_VALIDATION` con CNAME de validación mostrado por la API/UI. El dominio se activará en HTTPS cuando se añada ese CNAME y ACM lo emita.

### Corrección 2026-12-23 — borrado de dominio no debe tumbar el subdominio automático

- **Bug detectado**: al borrar un dominio asignado a un funnel, `DELETE /api/domains/:id` llamaba a `cleanupFunnelPublication`, que eliminaba también el tenant y archivos del subdominio automático del funnel, lo despublicaba (`status=draft`) y borraba su tenant de plataforma. En la prueba del usuario, borrar `prueba.levertools-sand.website` tumbó también `ketoslim-...levertools-sand.website`.
- **Corrección**: borrar un dominio elimina solo su tenant/S3/certificado ACM y desasocia el dominio de los funnels afectados (`domain_id=null`, manifiesto sin el target del dominio), manteniendo el funnel publicado y sirviendo en su subdominio automático `{slug}.levertools-sand.website`. No se toca ningún otro dominio ni tenant.
- **Seed limpio**: migración `011_cleanup_seed_domains` elimina los dominios demo falsos `www.pending-demo.com` / `www.error-demo.com` que aparecían activos y bloqueaban el borrado por ser principal.
- **Frontend**: `ConfirmDialog` muestra errores de borrado (p. ej. `primary_domain_required`) en lugar de fallar en silencio; el texto explica que el funnel vuelve a su subdominio automático.
- **Restauración**: se republicó el funnel `ketoSlim` tras el borrado previo; vuelve a estar publicado en `https://ketoslim-baja-de-peso-sin-pagar-por-adelantado.levertools-sand.website`. Tests de integración actualizados (20 pasan): borrar dominio no cambia el estado publicado ni elimina el tenant/archivos del subdominio automático.
- `www.cretopa.site` sigue en `verifying` porque el CNAME de validación ACM aún no está en DNS (no por el borrado); su tenant CloudFront sigue `Deployed`.

### Corrección 2026-12-24 — limpieza real, evaluación de certificado y múltiples funnels por dominio

- **Limpieza BD**: `DELETE /api/domains/:id` ahora elimina físicamente la fila de `domains` (antes soft-delete). Migración `012_multi_funnel_domains` purga dominios con `deleted_at` y elimina el índice único `funnels_domain_uq`. La base local queda solo con dominios vivos.
- **Dominio atascado en verifying**: `www.cretopa.site` tenía ACM `ISSUED` y certificado adjunto al tenant, pero CloudFront dejaba el dominio con `StatusReasonCode=not-evaluated`. `ensureCustomDomainTenant` ahora fuerza un `UpdateDistributionTenant` cuando el dominio no tiene `https-tenant-certificate`, para que CloudFront reevalúe; el dominio pasó a `active` y `https://www.cretopa.site` responde con TLS válido.
- **Auto-refresh UI**: la página Dominios consulta automáticamente `POST /api/domains/:id/verify` cada 15 s para dominios en `verifying` (límite backend subido a 600/h), aunque el modal DNS esté cerrado.
- **Múltiples funnels por dominio**: un dominio (subdominio de plataforma o personalizado) puede tener N funnels asignados. Cada funnel se publica en `https://{dominio}/{funnel.slug}/` (con y sin slash final; `?step=N` conserva el prefijo en la CloudFront Function). El subdominio automático `{slug}.levertools-sand.website` sigue en raíz.
  - Archivos en S3 bajo `sites/{domainSiteId}/{funnelSlug}/...`; assets hasheados compartidos en `/assets/...`.
  - Borrar/desasignar un funnel elimina solo sus HTML (`funnelBucketFiles`) y no el sitio del dominio; borrar el dominio elimina todo el sitio/tenant del dominio y los funnels siguen publicados en su subdominio automático.
  - Función `lt-path-rewrite` actualizada y desplegada: `/{slug}?step=2` → `/{slug}/step-2/index.html`, `/{slug}` → `/{slug}/index.html`.
  - Migración `012` quita la restricción de un solo funnel por dominio; `PATCH /api/funnels/:id` ya no devuelve `domain_in_use`.
- **Validación real AWS**: subdominio temporal `qa-multi-<ts>.levertools-sand.website` con dos funnels: publicación de ambos (35.5 s y 28.8 s), `GET /slug1/` 200, `GET /slug1` 200, `GET /slug1/?step=2` 200 con paso 2, `GET /slug2/` 200 con canonical correcto. Al borrar el dominio ambos funnels quedaron `published` en sus subdominios automáticos; recursos QA eliminados.
- Tests de integración actualizados (20 pasan) cubriendo dos funnels compartiendo dominio personalizado y subdominio de plataforma, URLs con path y borrado sin despublicar.

### Mejora 2026-12-24 — slugs editables por paso y URLs amigables

- Migración `013_funnel_steps_slug`: columna `funnel_steps.slug` (backfill: paso 1 = `funnel.slug`, paso N = `{funnel.slug}-paso-N`), `NOT NULL` e índice único `(funnel_id, slug)`.
- Cada paso tiene slug editable en el builder (**Ruta del paso**, input junto a las pestañas de pasos). Validación: minúsculas/números/guiones, 2–80, sin duplicados dentro del funnel, reservado `assets`. En dominios compartidos se valida al publicar que ningún slug de paso choque con otro funnel publicado en el mismo dominio (`409 step_slug_conflict`).
- Publicación: cada paso se sube a `sites/{siteId}/{step.slug}/index.html`; canonical y enlaces internos usan `/{step.slug}/`. Los enlaces `href="?step=N"` de artefactos freeform se reescriben a la ruta amigable del paso destino; `nextStepUrl` usa también la ruta amigable. En el subdominio automático se mantiene `index.html` raíz como alias del primer paso.
- URLs resultantes: en dominio asignado `https://{dominio}/{slug-paso}/` (p. ej. `https://www.cretopa.site/paso1/`, `/paso2/`, `/paso3/`); en subdominio automático `https://{funnel-slug}.levertools-sand.website/{slug-paso}/` (y raíz como alias del paso 1). El borrado de un funnel elimina solo sus archivos de paso del dominio compartido.
- Validación real en `test.levertools-sand.website`: funnel template con slugs editados a `paso1`, `paso2`, `paso3`; publish 200 en 36.2 s con `publicUrl=https://test.levertools-sand.website/paso1/`; `GET /paso1/`, `/paso1`, `/paso2/`, `/paso3/` devolvieron 200 con canonical correcto y contenido de cada paso; funnel de prueba eliminado (204). Tests de integración actualizados (20 pasan) incluyendo reescritura de `?step=2`, slugs por defecto, slugs editados y conflicto entre funnels del mismo dominio.

### Mejora 2026-12-24 — paso principal (raíz del dominio) y slug automático al mover la raíz

- Migración `014_funnel_steps_root`: columna `funnel_steps.is_root` (default `false`), backfill del primer paso en funnels sin dominio asignado e índice único parcial `funnel_steps_one_root (funnel_id) WHERE is_root`. Un funnel tiene como máximo un paso principal; los nuevos funnels crean el paso 1 como principal por defecto.
- El builder añade el checkbox **Página principal (sin slug)** en la barra de ruta del paso. El paso principal se publica en `/` (`index.html`, canonical `https://dominio/`) sin usar su slug; los demás pasos siguen en `/{slug}/`. Al marcar otro paso como principal, el paso que era principal se desmarca automáticamente y recibe un slug automático único (`{funnel.slug}` o `{funnel.slug}-paso-N`, con sufijo `-2`, `-3` si hay colisión). También puede desmarcarse el principal y dejar todos los pasos con slug.
- Dominios compartidos: solo puede existir un paso principal publicado por dominio. Si otro funnel intenta publicar con un paso principal en un dominio que ya tiene uno, la API devuelve `409 root_step_conflict` con el funnel/paso que ocupa la raíz; para publicar en `/{slug}/` debe desmarcarse la opción principal. La colisión de slugs de pasos no principales devuelve `409 step_slug_conflict`.
- El paso principal puede ser cualquiera (no solo el primero): su archivo es `index.html`, los enlaces `?step=N` apuntan a la URL amigable del paso destino (o `/` si el destino es el principal) y `publicUrl` usa `https://{dominio}/` (dominio asignado) o `https://{slug}.levertools-sand.website` (subdominio automático) cuando hay paso principal. Si no hay principal, usa la URL del primer paso.
- Validación real en `test.levertools-sand.website`: funnel template con paso principal en raíz (`publicUrl=https://test.levertools-sand.website/`, publish 30.3 s) y segundo funnel con paso no principal `/secundario/` (publish 35.3 s); `GET /` y `GET /secundario/` devolvieron 200 con canonical correcto y contenido; ambos funnels de prueba eliminados. Tests 20 pasan cubriendo raíz, re-root a otro paso, conflicto de raíz entre funnels, conflicto de slug y borrado sin afectar otros funnels.

### Mejora 2026-12-24 — página 404 personalizada genérica de Levertools

- **CloudFront (Terraform)**: `custom_error_response` para 403 y 404 ahora define `response_code = 404` y `response_page_path = "/404.html"` (con `error_caching_min_ttl = 0`), aplicado y desplegado en la MTD `E3AO2WMK0WXL06`. Antes no había página de error y se filtraba el XML `AccessDenied` de S3 (S3 devuelve 403 para claves inexistentes porque OAC no tiene ListBucket).
- **Backend**: `renderNotFoundPage()` genera una página HTML autocontenida genérica de Levertools (identidad oscura + oro, mensaje en español, `noindex`, sin enlaces que puedan provocar bucles). Cada publicación sube `404.html` a **ambos buckets** (`funnels` y `assets`) bajo `sites/{siteId}/404.html`: es necesario porque los errores de `/assets/*` se resuelven contra el origen de assets. La creación/verificación activa de dominios también sube la página, aunque aún no tengan funnels. No se incluye en el manifiesto de limpieza por funnel, así que borrar un funnel no elimina el 404 compartido del dominio.
- **Backfill**: se subió `404.html` a los sitios activos existentes (`www.cretopa.site`, `test.levertools-sand.website`, `magicoa-...`, `ketoslim-...`).
- **Validación real**: `GET https://www.cretopa.site/no-existe`, `GET https://test.levertools-sand.website/no-existe`, `GET https://ketoslim-...levertools-sand.website/no-existe` y `GET https://test.levertools-sand.website/assets/no-existe.png` devuelven **404**, `Content-Type: text/html; charset=utf-8`, cabeceras de seguridad y HTML de Levertools (“Esta página no existe”), sin XML de S3.
- **Alcance**: aplica a rutas inexistentes en dominios/subdominios asociados a un tenant. Un subdominio sin tenant sigue fallando en TLS/CloudFront antes de poder servir una página personalizada; el acceso directo a S3 sigue devolviendo 403 XML por seguridad. Tests 20 pasan (incluye verificación de `404.html` en ambos buckets); `terraform plan` sin drift.

### Ajuste 2026-12-24 — página 404 neutra sin marca

- Se eliminó toda referencia a Levertools de la página 404 (título, wordmark, pie); queda un diseño oscuro neutro con `ERROR 404`, “Esta página no existe”, mensaje de ayuda y nota para volver desde el navegador. Se mantiene el HTML autocontenido y `noindex`.
- Se resubió `404.html` a ambos buckets de los sitios activos y se invalidó `/404.html` por tenant; `GET https://www.cretopa.site/no-existe` devuelve 404 HTML sin la marca. Tests 20 pasan y Docker reconstruido.
