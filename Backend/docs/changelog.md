# Changelog — Backend

Cambios relevantes de comportamiento, contrato, datos, seguridad, configuración y operación. Las decisiones arquitectónicas se registran además como ADR.

## 2026-01-02

### Settings: cambio de correo verificado, sin Workspace, Billing gratis y contraseña con confirmación

- **Perfil / cambio de correo**: `PATCH /api/settings/profile` ahora solo acepta `{ name }`. El correo pasa a un flujo verificado en 3 pasos: `POST /api/settings/email/request-code` envía un OTP de 6 dígitos **al correo actual registrado** (plantilla `emailChangeCodeEmail`, propósito `email_change`, TTL 10 min, cooldown 60 s, rate limit `emailSendIp`, respuesta con correo enmascarado); `POST /api/settings/email/verify-code` valida el código y emite un `changeToken` aleatorio de un solo uso (propósito `email_change_verified`, TTL 15 min); `PATCH /api/settings/email` con `{ email, token }` valida que el nuevo correo sea distinto y no esté en uso (`422`/`409 email_taken`), actualiza `users.email`, consume el token y los códigos, y audita `settings.email_changed`. Códigos inválidos → `invalid_email_change_code`; token expirado/reutilizado → `email_change_token_invalid`.
- **Base de datos**: migración `017_email_change` amplía el `CHECK` de `auth_codes.purpose` con `email_change` y `email_change_verified`. Nueva función `issueAuthCodeValue` en `src/auth/codes.ts` (reutilizada por `issueAuthCode`).
- **Workspace eliminado de Settings**: pestaña Workspace retirada del frontend y endpoint `PATCH /api/settings/workspace` eliminado (404); `workspace` queda como dato de solo lectura en `GET /api/settings`. `/settings/workspace` redirige a `/settings/profile`.
- **Billing**: sin cobros ni precios por ahora; la pestaña muestra únicamente el plan **Gratis / Free** y la nota "Sin cobros, facturas ni métodos de pago por ahora." (se eliminan "Pro", 29 €/mes, fecha de facturación y botón "Gestionar plan").
- **Seguridad / contraseña**: el formulario exige contraseña actual, nueva contraseña y repetición (`confirmPassword`); valida mínimo 12 caracteres, que la nueva sea distinta de la actual y que ambas coincidan antes de llamar a `POST /api/auth/change-password` (que sigue verificando la actual con Argon2 y revocando otras sesiones).
- **Frontend**: `Front/src/features/settings/settings-page.tsx` reescrito (flujo de correo con código/reenvío y cooldown, nombre separado, Billing gratis, contraseña con confirmación); `Front/src/lib/api/client.ts` actualizado (`requestEmailChangeCode`, `verifyEmailChangeCode`, `changeEmail`; retirado `updateWorkspace`).
- **OpenAPI y docs**: `src/openapi.ts`, `requirements/07-settings-dashboard.md`, `requirements/02-api-contract.md`, `requirements/11-auth-email-codes.md` y `Front/docs/design/screens/settings.md` actualizados.
- **Validación**: test de integración nuevo en `Backend/tests/integration/api.test.ts` (24 tests en verde); `npm run typecheck`, `npm run lint` y `npm run build` en backend y `npm run typecheck`/`npm run build` en frontend.
- **Despliegue en EC2 (2027-01-02)**: backup `pg_dump -Fc` en `/mnt/levertools-data/backups/pre-017-20270102-155442.dump`; código actualizado en `/opt/levertools/backend`; imagen `levertools-api:prod` reconstruida (`8188c83e684e`), con rollback disponible en `levertools-api:rollback-20270102` (`35f77224d324`); migración `017_email_change` aplicada (`schema_migrations` = 17); `api` recreada y `healthy`, `postgres` sin tocar; `/api/health` y `/api/ready` 200 por loopback y por `https://api.levertools.com`.

## 2026-12-27

### Fix IP real del visitante con `api.levertools.com` proxied en Cloudflare (Opción 2)

- **Bug**: al registrar pedidos Adcombo se enviaba una IP de EE. UU. (edge de Cloudflare) en lugar de la del visitante. Causa: `api.levertools.com` está proxied en Cloudflare y con `TRUST_PROXY=1` (sin `trusted_proxies` en Caddy) Express tomaba como `req.ip` la IP del edge de Cloudflare; el backend sí enviaba `req.ip` en el campo `ip` a Adcombo. Afectaba también a rate limiting e `ip_hash`.
- **Solución (sin cambios de código del backend)**: `Backend/deploy/Caddyfile` tiene bloque global `servers { trusted_proxies static <15 rangos IPv4 + 7 IPv6 oficiales de Cloudflare>; client_ip_headers CF-Connecting-IP }`, `reverse_proxy 127.0.0.1:3000 { header_up X-Forwarded-For {client_ip} }` y `log` (access log JSON en journald). Caddy solo acepta `CF-Connecting-IP` cuando el peer TCP es de Cloudflare y reenvía a Express un `X-Forwarded-For` con la IP real; Express con `TRUST_PROXY=1` (un salto: Caddy) obtiene la IP real.
- **Segunda iteración (necesaria)**: la primera versión configuraba `trusted_proxies`/`client_ip_headers` pero no `header_up`. Los logs de la API mostraron que Caddy seguía enviando `x-forwarded-for = 179.6.35.155, 104.22.86.181` (visitante + edge de Cloudflare) y Express tomaba la IP del edge (EE. UU.); el access log de Caddy sí mostraba `client_ip` correcto, por eso la primera verificación fue incompleta. Se añadió `header_up X-Forwarded-For {client_ip}` y se recargó Caddy.
- **Despliegue**: copiado a `/etc/caddy/Caddyfile` en la EC2, `caddy validate` OK, `systemctl reload caddy`. Sin redeploy de la API ni cambios en `backend.env`.
- **Verificación en la EC2 (logs de la API)**: petición vía Cloudflare (`/api/health?via=fix1`) → la API recibe `x-forwarded-for = 179.6.35.155` (un único valor, IP real del operador) y en Caddy `remote_ip=172.68.12.233` (edge), `client_ip=179.6.35.155`; petición directa al origen con `CF-Connecting-IP: 1.2.3.4` y `X-Forwarded-For: 1.2.3.4` falseados (`via=fix2`) → la API recibe `x-forwarded-for = 179.6.35.155` (IP TCP real; cabeceras falseadas ignoradas). `https://api.levertools.com/api/health` → 200. Los pedidos Adcombo ya creados conservan la IP anterior; los nuevos usan la IP real.
- **Documentación**: `requirements/12` (§2, §3, §4.1, §4.2, §6, §9, §11, §15, §16), `infrastructure/02-architecture.md`, `06-domains-ssl.md`, `09-iam-and-credentials.md`, `12-validation-and-runbooks.md`, ADR 0007 y `deploy/README.md` actualizados: `api.levertools.com` queda proxied en Cloudflare (prevalece sobre el DNS-only anterior).
- **Pendiente (manual/requiere aprobación)**: confirmar Cloudflare SSL/TLS **Full (strict)**, activar WAF/reglas gestionadas, rate limiting y Bot Fight Mode; restringir el SG 80/443 a rangos de Cloudflare y/o Authenticated Origin Pulls; verificar con un pedido real en Adcombo que registra la IP del visitante.

### Backend + PostgreSQL desplegados en una única EC2 (alcance sin frontend)

- **Alcance**: solo backend + PostgreSQL + Caddy en EC2 (`us-east-2`). El frontend React/Vite queda **fuera de alcance**: no forma parte del stack Docker/EC2 y se despliega manualmente por separado. `requirements/12-ec2-single-instance-deployment.md` y `deploy/README.md` actualizados en ese sentido.
- **Permisos**: `levertools-agent` recibió `IAMFullAccess` (además de `ReadOnlyAccess`, `AmazonS3FullAccess`, `CloudFrontFullAccess`, `AWSCertificateManagerFullAccess`, `AmazonEC2FullAccess`); simulación IAM `allowed` para todo el bloque de rol/instance profile/`PassRole` y EC2 en `us-east-2`. `ssm:StartSession`/`SendCommand` siguen denegados (no bloquean: acceso por SSH). Se recomienda sustituir `IAMFullAccess` por la política acotada del doc 16.
- **Terraform apply**: `9 added, 0 changed, 0 destroyed` → EC2 `i-081c6c9bb1271be78` (`lt-prod-backend`, `t3.medium`, IP `3.136.206.242`), EIP, SG `sg-01f1f82690fd839a9`, EBS datos `vol-0703fa0949cbc0744` (40 GB gp3 cifrado, xfs en `/mnt/levertools-data`), key pair `levertools-prod-backend`, rol/instance profile `levertools-backend-role`. `admin_cidr` actualizado a `179.6.35.155/32`. El backend de Terraform requiere `AWS_PROFILE=levertools` exportado.
- **Bootstrap**: `user_data.sh` fallaba en AL2023 porque `dnf install curl` entra en conflicto con `curl-minimal`; se quitó `curl` de la lista y se ejecutó el resto del script en la instancia. Quedaron Docker 25.0.14, Compose v5.8.1, Caddy v2.11.9, `ec2-user` en grupo `docker` y EBS montado.
- **Imagen API**: `docker compose build` exige buildx ≥ 0.17.0 (AL2023 trae 0.12.2); se construyó con `docker build -t levertools-api:prod /opt/levertools/backend`.
- **Despliegue**: `/opt/levertools` con `docker-compose.yml`, `backend/`, `backend.env` y `postgres.env` (`chmod 600`, secretos nuevos `SESSION_SECRET`/`CSRF_SECRET`/`ENCRYPTION_KEY_B64`/password PostgreSQL; `RESEND_API_KEY` y `BUILDER_IA_DEEPSEEK` tomados del `.env` local). `postgres:19.0-alpine` healthy y migraciones `001`…`016` aplicadas + skills sincronizadas. `levertools-api:prod` healthy; `/api/health` → `{"status":"ok"}` y `/api/ready` → `{"status":"ready","database":"ok","redis":"not_configured"}` (aviso esperado `Redis missing for rate limiting`; store en memoria).
- **Rol de instancia**: verificado en la EC2 (`assumed-role/levertools-backend-role/i-081c6c9bb1271be78`, lectura S3 `sites/*`). Sin claves AWS estáticas.
- **Caddy/TLS**: Caddy activo con `/etc/caddy/Caddyfile`; Let's Encrypt falla con NXDOMAIN porque `api.levertools.com` aún no existe en DNS. No hay token Cloudflare: el registro `A api.levertools.com` → `3.136.206.242` (DNS-only) es manual y no bloquea el backend.
- **Sin drift y reinicio validado**: el `user_data` corregido se aplicó en Terraform (update in-place con stop/start); `terraform plan` → `No changes`. Tras el reinicio, Docker, Caddy, el montaje EBS y ambos contenedores (`api`, `postgres` healthy) arrancaron solos y `schema_migrations` conserva 16 migraciones.
- **Pendiente**: DNS + TLS, backups automáticos (`pg_dump` + snapshots EBS) y prueba de restauración, rollback y validación end-to-end.

## 2026-12-25

### Artefactos de despliegue single EC2 implementados (apply pendiente de IAM/Cloudflare)

- Nuevo módulo Terraform `infrastructure/terraform/modules/ec2-backend` (EC2 `t3.medium` AL2023, EBS cifrado, Elastic IP, SG 80/443 + SSH restringido, rol/instance profile `levertools-backend-role` con S3 `sites/*`, CloudFront tenants/invalidaciones y ACM para certificados de dominios, key pair, `user_data` con Docker/Compose/Caddy host y montaje de datos) e integrado en `environments/production`; `terraform validate`/`plan` correctos (9 recursos a añadir, 0 cambios en base).
- Archivos de despliegue en `Backend/deploy/`: `docker-compose.prod.yml` (solo `api` + `postgres`, red `lever-net`, API en `127.0.0.1:3000`, PostgreSQL sin puerto público, volumen `/mnt/levertools-data/postgres`), `Caddyfile`, `backend.env.example`, `postgres.env.example` y `README.md`.
- `Dockerfile` stage `migrate` corregido para ejecutar `node dist/db/migrate-cli.js`; `Front/wrangler.jsonc` añadido para Cloudflare Workers Static Assets (`./dist`, SPA fallback).
- Clave SSH local generada fuera del repo para el key pair de Terraform.
- Estado: **no aplicado todavía**. Bloqueo: faltan permisos IAM en `levertools-agent` (`CreateRole`, `CreateInstanceProfile`, `AddRoleToInstanceProfile`, `PutRolePolicy`, `PassRole`) y no hay token de Cloudflare para Workers/DNS `api.levertools.com`. No se ha creado ningún recurso AWS ni desplegado frontend/backend.

## 2026-12-25

### Requerimiento de despliegue profesional en una sola EC2 con Docker (documentación)

- Nuevo `requirements/12-ec2-single-instance-deployment.md`: arquitectura de producción con frontend en Cloudflare Workers Static Assets (`app.levertools.com`), backend y PostgreSQL en una única EC2 `us-east-2` con exactamente 2 contenedores/imágenes Docker (`api` + `postgres`), Caddy en el host para TLS (`api.levertools.com`), DNS-only para API, Terraform `ec2-backend`, IAM/instance profile, variables/secretos, compose de producción, migraciones con `node dist/db/migrate-cli.js`, backups/restauración, hardening, release/rollback y checklist de aceptación.
- Estado de permisos verificado 2026-12-25: `levertools-agent` cuenta con `AmazonEC2FullAccess` y dry-run EC2 OK; faltan permisos IAM (`CreateRole`, `CreateInstanceProfile`, `AddRoleToInstanceProfile`, `PutRolePolicy`, `PassRole`) y SSM; no hay EC2/EIP/key pair/volumen creados todavía. Cloudflare Workers/DNS requiere token o acción manual.
- ADR 0007 actualizado (2 contenedores + Caddy en host + Workers), `requirements/10-docker-runtime.md`, `architecture/02-system.md`, `README.md`, `roadmap.md` y documentos de infraestructura alineados con el requisito 12. Sin cambios de código ni despliegue ejecutado.

## 2026-12-24

### Implementación de verificación de email y recuperación con códigos OTP vía Resend

- **Registro**: `POST /api/auth/register` crea usuario/workspace con `email_verified_at = null`, envía OTP de 6 dígitos por Resend y devuelve `202 verification_required` sin cookie ni sesión; si el envío falla revierte la creación y devuelve `503 email_delivery_failed`/`email_not_configured`.
- **Verificación**: nuevos `POST /api/auth/verify-email` (`{email,code}` → `200 AuthResponse` + cookie + CSRF) y `POST /api/auth/verify-email/resend` (`202` genérico). Login con contraseña correcta sin verificar devuelve `403 email_not_verified`.
- **Recuperación**: `POST /api/auth/forgot-password` envía OTP de recuperación (15 min) con respuesta `202` genérica; `POST /api/auth/reset-password` recibe `{email,code,password}`, consume el código, actualiza contraseña y revoca todas las sesiones. Se retiró el uso de `password_reset_tokens` y el enlace `?token=`.
- **Seguridad**: OTP HMAC-SHA256 con `SESSION_SECRET`, un solo código activo por usuario/propósito (índice único parcial), expiración 10/15 min, máximo 5 intentos, reenvío mínimo 60 s, lock de fila, comparación timing-safe, respuestas genéricas y auditoría sin códigos. Nuevos rate limits `verifyEmail`, `resendVerification`, `resetPassword` y `emailSendIp`; CSRF exento para las dos rutas nuevas de verificación.
- **Resend**: dependencia `resend@6.51.2`; `src/mail.ts` con transportes `resend`, `smtp` y `disabled`; plantillas HTML/texto en `src/emails/auth-codes.ts`; `createApp` acepta mailer inyectado para tests. Configuración `MAIL_TRANSPORT`, `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_REPLY_TO`; producción exige `resend` configurado. `.env`/`.env.docker` locales actualizados con la API key y `MAIL_FROM=no-reply@levertools.com`; `.env.docker.example` con placeholders.
- **Base de datos**: migración `015_auth_codes` (tabla `auth_codes` + backfill de `users.email_verified_at`) y `016_brand_levertools` (renombra demo `ana@levartools.test` → `ana@levertools.test`, workspace `Levartools`/`levartools` → `Levertools`/`levertools`, textos demo). `password_reset_tokens` queda legacy.
- **Marca**: corrección de `levartools` → `levertools` en backend, docs y referencias de frontend; el TXT de verificación de dominio pasa a `_levertools` manteniendo compatibilidad de lectura con `_levartools` para dominios ya verificados.
- **Validación**: backend `npm run typecheck`, `npm run lint`, `npm test` (23 tests, con mailer fake y regresión de OTP/Reset) y `npm run build` en verde; frontend de `../Front` actualizado con `/verify-email`, reenvío, login `email_not_verified` y reset por código, con `npm run typecheck`, `npm run build` e `impeccable detect` limpio. Docs de pantallas/flujo actualizadas y enlaces verificados.

## 2026-12-24

### Requisitos de verificación de email y recuperación con códigos OTP vía Resend (documentación inicial)

- Nueva especificación `requirements/11-auth-email-codes.md`: registro con código OTP de 6 dígitos enviado por Resend sin sesión hasta verificar, login bloqueado para cuentas sin verificar (`403 email_not_verified`), reenvío de código, recuperación de contraseña por `{email,code,password}` con revocación de sesiones y errores genéricos.
- Modelo de datos objetivo: migración `015_auth_codes` con tabla `auth_codes` (propósito, HMAC del código, expiración, intentos, consumo, `provider_message_id`, índice único parcial de código activo) y backfill de `users.email_verified_at`; `password_reset_tokens` queda legacy.
- Contrato API, auth/sesiones, seguridad (HMAC, 5 intentos, expiración 10/15 min, reenvío 60 s, rate limits, CSRF y auditoría sin códigos), stack (SDK `resend`), Docker/entorno (`MAIL_TRANSPORT`, `RESEND_API_KEY`, `MAIL_FROM`), pruebas/aceptación y roadmap actualizados; ADR `0009-resend-auth-codes.md` añadido.
- Estado: **solo documentación**; no se modificó código, migraciones, configuración ni frontend. El flujo actual sigue siendo registro con sesión inmediata y reset por enlace.

## 2026-12-24

### Corrección de persistencia de pedidos Adcombo en PostgreSQL y prueba real

- `POST /api/public/adcombo/orders`: `warnings` se guarda con `JSON.stringify` para JSONB real; antes node-postgres enviaba el array JS como array PostgreSQL y el insert fallaba después de que Adcombo ya había creado la orden, devolviendo 500 y perdiendo el `adcombo_order_id`.
- Prueba real controlada: pedido de prueba creado en Adcombo (`order_id 146979518`, oferta `36059` / `Magicoa - MX`, estado `hold`, `17.5 USD`, IP pública vía `TRUST_PROXY=1`). La fila local de prueba se reparó con estado `created` y `provider_status=hold`; el precio de la oferta `pruebva` se corrigió de `990 USD` a `17.5 USD` para eliminar el warning de discrepancia.
- Verificación con PostgreSQL real y respuesta simulada de Adcombo: el endpoint devolvió 200 y `warnings` quedó como array JSONB (`jsonb_typeof = array`). Tests 20 pasan; typecheck, lint y build correctos; Docker reconstruido y healthy.

## 2026-12-24

### Página 404 neutra (sin marca Levertools)

- Se retiró el nombre Levertools de la página 404; ahora es un HTML oscuro neutro con “ERROR 404”, “Esta página no existe” y ayuda para volver. Se actualizaron ambos buckets en los sitios activos, se invalidó el 404 en los tenants y se verificó en real. Tests 20 pasan y Docker healthy.

## 2026-12-24

### Página 404 personalizada genérica de Levertools

- CloudFront MTD actualizada en Terraform con `custom_error_response` 403/404 → `404` + `/404.html`; ya no se muestra el XML `AccessDenied` de S3.
- `renderNotFoundPage()` y subida automática de `404.html` a ambos buckets por `siteId` en publicaciones y activación de dominios; backfill de sitios activos existentes; limpieza por funnel no borra el 404 compartido.
- Validación real con 404 HTML en `www.cretopa.site`, `test.levertools-sand.website`, funnel automático y assets inexistentes. Tests 20 pasan y `terraform plan` sin drift.

## 2026-12-24

### Paso principal sin slug en la raíz del dominio

- Migración `014_funnel_steps_root` (`is_root` + índice único parcial) y checkbox **Página principal (sin slug)** en el builder; el paso principal se publica en `/`, los demás en `/{slug}/`.
- Al marcar otro paso como principal, el anterior recibe automáticamente un slug único; puede haber como máximo un paso principal publicado por dominio (`409 root_step_conflict`) y sin colisiones de slugs no principales (`409 step_slug_conflict`). Cualquier paso (no solo el primero) puede ser principal.
- Validación real en `test.levertools-sand.website`: `/` con paso principal y `/secundario/` con segundo funnel, ambos 200 con canonical correcto; recursos QA eliminados. Tests 20 pasan, build frontend, Docker healthy y Terraform sin drift.

## 2026-12-24

### Slugs editables por paso y URLs amigables

- Migración `013_funnel_steps_slug` y campo `FunnelStep.slug` editable en el builder (**Ruta del paso**); defaults `funnel.slug` / `funnel.slug-paso-N`, unicidad por funnel y control de colisiones entre funnels del mismo dominio al publicar (`409 step_slug_conflict`).
- Publicación por paso en `/{step.slug}/index.html` para todos los targets; canonical y enlaces internos amigables (se reescriben `?step=N` a `/{slug-paso}/`); raíz como alias del paso 1 en subdominios automáticos. En dominios asignados `publicUrl = https://{dominio}/{slug-paso-1}/`.
- Validación real en `test.levertools-sand.website` con slugs `paso1/paso2/paso3`: publish 200, `/paso1/`, `/paso1`, `/paso2/`, `/paso3/` 200 con canonical y contenido correctos; funnel de prueba eliminado. Tests 20 pasan, build frontend, Docker healthy y Terraform sin drift.

## 2026-12-24

### Limpieza real de dominios, verificación automática y múltiples funnels por dominio

- Borrado físico de dominios eliminados y migración `012_multi_funnel_domains` que purga soft-deleted y quita el índice único de un funnel por dominio.
- Dominios atascados en `verifying` por `not-evaluated` de CloudFront se reevalúan forzando un update del tenant; la UI hace polling automático de dominios `verifying`.
- Publicación multi-funnel por dominio: `https://{dominio}/{slug}/` (plataforma y personalizado), S3 `sites/{siteId}/{slug}/...`, CloudFront Function conserva el prefijo para `?step=N`, limpieza selectiva de HTML por funnel y borrado de dominio sin despublicar los funnels (vuelven al subdominio automático).
- Validación real AWS con dos funnels en un subdominio de plataforma temporal: ambos paths y `?step=2` 200, canonical correcto y borrado de dominio conservando ambos funnels en sus subdominios automáticos. Tests 20 pasan; build frontend y Docker healthy.

## 2026-12-23

### Publicación estática S3 + CloudFront y dominios personalizados (integración backend + frontend)

- Nuevo publicador backend (`src/modules/publishing/`): render de pasos blocks/freeform a HTML en S3, assets CSS/JS hasheados en bucket de assets, manifiesto de publicación, tenants dinámicos de CloudFront (plataforma y dominio), espera a `Deployed`, invalidación selectiva de rutas HTML, limpieza de tenants/archivos con deshabilitar→eliminar e idempotencia reintentable. AWS SDK v3 añadido (`@aws-sdk/client-s3@3.1196.0`, `@aws-sdk/client-cloudfront@3.1196.0`).
- Migración `008_publishing_sites`: `site_id`, `apex_hostname`, `redirect_apex`, `cf_tenant_id`, `cf_tenant_name`, `error_message`, `funnel_publications.published_manifest`; slug global único para funnels activos y un funnel activo por dominio; slugs reservados.
- `POST /api/funnels/:id/publish` devuelve `publicUrl` real (`https://{slug}.levertools-sand.website` o `https://www.cliente.com`), sube el sitio al `siteId` del funnel y al del dominio asignado, y publica el HTML canonical correcto. `GET /api/funnels`/`:id` incluyen `siteId`/`publicUrl`.
- Dominios: alta normalizada apex/www con `redirectApex`; `dnsRecords` con CNAME www, ALIAS/TXT `_cf-challenge` para apex y TXT de propiedad; verificación DNS real con timeout; tenant único con certificado gestionado CloudFront (`ValidationTokenHost=cloudfront`) y estados `pending/verifying/active/error` con mensajes; borrado limpia tenant/S3 y despublica funnels.
- CloudFront Function `lt-path-rewrite` traduce `?step=N` a `/step-N/index.html`; desplegada en `LIVE` (`DEPLOYED`) y `terraform plan` sin drift.
- API pública `/api/public/*` con CORS abierto sin credenciales para formularios/leads/eventos desde dominios publicados; CSP/cabeceras de CloudFront ya existentes.
- Frontend: selector de dominio en builder, guardado previo a publicar (republicación sin reenviar `status`), error real del backend y enlace a la URL; página de dominios con checkbox apex→www, registros DNS con notas/copia, estados y polling de `verifying`, y edición de tipos/cliente.
- Variables nuevas: `PUBLISH_DRIVER`, `PUBLIC_API_URL`, `AWS_REGION`, `S3_FUNNELS_BUCKET`, `S3_ASSETS_BUCKET`, `CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID`, `CLOUDFRONT_CONNECTION_GROUP_ID`, `CLOUDFRONT_ROUTING_ENDPOINT`, `CLOUDFRONT_PLATFORM_DOMAIN`; producción exige `PUBLISH_DRIVER=aws`. `.env.docker.example` actualizado; credenciales locales fuera de git.
- Tests: 19 integración (3 nuevos de publicación/dominios con proveedor mock) pasan; `typecheck`, `lint`, build frontend OK; Docker reconstruido y healthy.
- Validación real AWS (documentada en `docs/infrastructure/18-publishing-integration-report.md`): publish 3 pasos 28.7 s, HTML/step-2/assets 200 con tipos/TTL, republicación ~1.0 s con invalidación visible, CORS preflight 204 y limpieza 35.5 s con tenants/S3 vacíos.
- Decisión en ADR 0008; pendiente validación real con dominio de cliente (certificado gestionado + apex 301), despliegue EC2/Cloudflare y formularios publicados contra API local por mixed content.

### Subdominios de levertools-sand.website desde Dominios y selector al publicar

- Migración `009_platform_subdomains`: `domains.domain_type` (`platform`/`custom`); backfill de hostnames `*.levertools-sand.website`. `POST /api/domains` acepta `domainType: "platform"` con label/FQDN, valida reservados/duplicados/colisiones con slugs de funnels, crea el tenant de plataforma (certificado wildcard compartido) y lo deja activo; `verify` refresca el estado del tenant sin DNS.
- `Domain` añade `domainType`; `dnsRecords` vacío para subdominios de plataforma. `uniqueSlug` evita labels ya usados por subdominios de plataforma.
- Un funnel puede asignar un `domainId` de tipo `platform` o `custom`; al publicar se sube al `site_id` del dominio, se sirve en `https://label.levertools-sand.website` con canonical correcto y se invalida su tenant. La opción automática `{slug}.levertools-sand.website` se mantiene.
- Frontend: Domains añade **Crear subdominio** (label + `.levertools-sand.website`), modal de estado sin DNS y badge de subdominio; el selector del builder agrupa **Subdominios Levertools**, **Dominios personalizados** y la opción automática.
- Validación real AWS: creación de subdominio QA `active` en 38.4 s, publicación del funnel en 34.8 s, HTML 200 con canonical correcto y contenido, eliminación de dominio 204 en 67.1 s (dos tenants + S3) y funnel 204 en 0.7 s; recursos QA eliminados.
- Tests: **20 integración pasan** (nuevo test de subdominio de plataforma + colisión de slug + publicación + limpieza); `typecheck`, `lint`, build frontend y Docker healthy.

## 2026-12-12

### Corrección de instrucciones DNS para dominios personalizados

- `dnsRecords` devuelve `name` relativo a la zona (`www`, `@`, `_cf-challenge`, `_levertools`) y `fqdn` absoluto. La UI muestra el host relativo copiable, el FQDN como referencia y advierte de no repetir el dominio; evita registros como `_levertools.dominio.com.dominio.com` que provocaban `dns_not_found` al verificar.
- Tests de integración actualizados (20 pasan), build frontend OK y Docker reconstruido.

### Verificación DNS robusta y fallback de apex

- `verifyDomainDns` usa DNS-over-HTTPS (Cloudflare + fallback Google) en lugar de depender de la caché del resolver local/ISP; corrige verificaciones bloqueadas por NXDOMAIN antiguo tras cambiar registros TXT.
- Si CloudFront devuelve `CNAMEAlreadyExists` al crear el tenant con `[www, apex]`, se reintenta solo con `www`, se marca `redirect_apex=false` y el dominio queda activo con aviso en la UI para configurar forwarding del apex. Error específico `domain_conflict` si el fallback también falla.
- Validación real con `www.cretopa.site`: activo en ~10 s con tenant `Deployed` y TLS válido; apex queda pendiente de forwarding o de liberar el recurso CloudFront que lo reclama en otra cuenta.

### Certificado ACM propio para dominios personalizados

- CloudFront `ManagedCertificateRequest` no emitía certificado en esta cuenta (tenant quedaba HTTP-only). Se implementa flujo con ACM en `us-east-1`: `RequestCertificate` DNS, migración `010_custom_domain_acm`, CNAME de validación visible en `dnsRecords`, espera a `ISSUED`, adjunto al tenant con `Customizations.Certificate.Arn` y activación solo con `https-tenant-certificate`. `@aws-sdk/client-acm@3.1196.0` añadido.
- `www.cretopa.site`: tenant desplegado con fallback `www` (apex reclamado por otro recurso CloudFront), certificado ACM pendiente con CNAME mostrado en el frontend para completar la validación.
- Tests 20 pasan, `typecheck`, `lint`, build frontend y Docker healthy.

### Corrección: borrar dominio no afecta al subdominio automático del funnel

- `DELETE /api/domains/:id` ya no llama a `cleanupFunnelPublication`: solo borra tenant/S3/certificado ACM del dominio y desasocia el funnel, que permanece `published` en `{slug}.levertools-sand.website`.
- Migración `011_cleanup_seed_domains` retira dominios demo falsos; UI muestra errores de borrado (p. ej. dominio principal) en el diálogo.
- Funnel `ketoSlim` republicado; tests 20 pasan, build frontend y Docker healthy.

### IA DeepSeek

- Nuevo proveedor `deepseek` mediante `BUILDER_IA_DEEPSEEK` y API compatible OpenAI (`https://api.deepseek.com`, modelo por defecto `deepseek-flash`).
- `POST /api/ai/landing` usa el proveedor configurado (`AI_PROVIDER`); `POST /api/ai/landing/deepseek` fuerza DeepSeek.
- JSON mode de DeepSeek con `thinking.disabled`, timeout, reintento acotado, validación Zod, normalización de tipos de bloque y auditoría.
- La clave solo se usa en servidor; nunca se devuelve, loguea ni envía al frontend.
- Si no hay proveedor configurado, se mantiene el generador mock de desarrollo.

### PostgreSQL de `../DB`

- Backend conectado a la instancia `lever-postgres` del proyecto `lever-db` (PostgreSQL 19.0, puerto 5433).
- Migraciones y seed ejecutados contra la base real; CRUD API → PostgreSQL verificado.
- El compose del backend sigue sin contener PostgreSQL.

### Stack DB-only

- Redis y worker retirados del compose local; el stack actual es API + PostgreSQL externo.
- `REDIS_URL` queda opcional/futuro; sin Redis, rate limiting en memoria (una instancia).
- `/api/ready` reporta `redis: "not_configured"` cuando no aplica.

### Documentación

- Nueva skill `backend-docs-maintenance` para exigir actualización senior de `/docs` en cada cambio.
- ADR de DeepSeek y actualización de contrato, stack, Docker y README.

## 2026-12-18

### Skills de IA seleccionables

- Nuevas skills de generaci?n en `Backend/content/skills/`: direcci?n de arte, copy de venta, estructura de funnel, composici?n Levertools y auditor?a de conversi?n.
- Migraci?n `002_skills` y tablas `skills`, `skill_versions`, `skill_bundles`, `skill_bundle_items`; `ai_generations` guarda `skill_version_ids` y `plan`.
- `npm run db:sync-skills` sincroniza archivos versionados a PostgreSQL sin sobrescribir versiones publicadas.
- `GET /api/ai/skills` expone cat?logo p?blico y bundles sin revelar el system prompt.
- `POST /api/ai/landing` acepta `bundleId` y `skillIds` (m?ximo 4 seleccionables); las skills obligatorias se aplican siempre.
- DeepSeek pasa a pipeline de dos fases: plan de direcci?n/oferta/estructura y materializaci?n a bloques; respuesta incluye `plan` y `skillsUsed`.
- Front builder a?ade selector de bundles y skills individuales en el panel IA, con estado ?Autom?tico?.
- Tests de integraci?n ampliados: cat?logo, selecci?n v?lida y rechazo de skills inexistentes.

### Landing libre HTML/CSS/JS con bloques detectados

- Nuevo modo `freeform` por paso: la IA (DeepSeek) genera HTML/CSS/JS libre anotado con `data-lt-*` y el backend lo analiza con `parse5` para extraer un manifiesto de bloques/campos editables.
- Nuevo endpoint `POST /api/ai/landing/freeform`; usa skill obligatoria `freeform-landing-contract` + `landing-conversion-audit` y las skills seleccionadas.
- Migraci?n `003_freeform`: tabla `landing_artifacts`; columnas `funnel_steps.render_mode`, `artifact_id`, `artifact_patches`; `ai_generations.output_format`, `artifact_id`.
- El builder renderiza la landing libre en iframe sandbox y permite seleccionar bloques detectados, editar textos/im?genes/enlaces/estilos y guardar parches.
- Publicaci?n freeform con CSP sandbox y parches aplicados en servidor; el JS generado no corre en el origen autenticado.
- Test de integraci?n: generaci?n freeform mock, PATCH de paso, publicaci?n y render con parche y CSP sandbox.

### Freeform editable: im?genes, videos, enlaces/botones y acciones de formulario

- El manifiesto freeform detecta y expone campos `image`, `video` (`<video>`/`<iframe>`), `link` (`<a>` o bot?n CTA) y `form` (`action`), adem?s de `text`; cada bloque incluye `anchorId` (`id` garantizado en el HTML).
- Los parches aceptan ahora `field: "video"` y `field: "form"`; `PATCH /api/funnels/:id` los valida con Zod y `applyFreeformPatches` aplica URLs seguras (`https`, `/`, `#`, `data:image/*;base64` para im?genes) y normaliza embeds de YouTube/Vimeo en iframes.
- Formularios: `action` puede ser URL `https` (redirecci?n nativa) o `#ancla` (se marca `data-lt-scroll="true"` y el script confiable del render p?blico hace scroll suave al enviar); enlaces/botones con `#ancla` tambi?n hacen scroll suave.
- El skill `freeform-landing-contract` y el system prompt de generaci?n freeform exigen anotar im?genes, videos, enlaces/botones CTA y formularios sin limitar el dise?o HTML/CSS/JS.
- Tests de integraci?n ampliados: manifiesto con `anchorId`/campos, parches de imagen/video/link/form y publicaci?n con scroll y redirecci?n externa.
- Front: inspector del canvas con carga de imagen (URL o archivo ?250 KB), reemplazo de video por URL, selector Secci?n/URL externa para enlaces, botones y formularios.

### Paleta global editable en landings freeform

- `manifest.palette` extrae los colores ?nicos usados por la landing (variables CSS `--lt-*` y literales hex/rgb/hsl en CSS y atributos de color del HTML), normalizados a `#rrggbb`; etiqueta roles sem?nticos (`Principal`, `Fondo`, `Superficie`, `Texto`, etc.) cuando existen variables y deja el resto como `Color N`.
- Nuevo parche `{ nodeId: "__palette__", field: "palette", value: { "#original": "#nuevo" } }` aceptado en `artifactPatches`; `renderFreeformDocument` reemplaza los colores en una sola pasada sobre todo el CSS y el HTML, cubriendo variables CSS, gradientes, sombras, estilos inline y conservando el alpha original en `rgba`.
- `GET /api/funnels/:id` enriquece manifiestos antiguos sin `palette` extray?ndola del HTML/CSS del artefacto.
- El skill `freeform-landing-contract` y el system prompt recomiendan las variables `--lt-primary`/`--lt-bg`/`--lt-surface`/`--lt-text` sin impedir colores adicionales, manteniendo la libertad total de dise?o.
- Front: nueva secci?n "Paleta de la landing" en el canvas freeform con selector de color por token, preview en vivo en el iframe sandbox y bot?n Restablecer; los cambios se guardan en `artifactPatches`.
- Test de integraci?n ampliado: `manifest.palette` con rol `Principal`, parche de paleta y publicaci?n verificando reemplazo de `--lt-primary`/`--lt-bg` y ausencia del color original.

### Operaciones estructurales de bloques freeform con IA

- Nuevo endpoint `POST /api/ai/landing/freeform/block` con `action`: `insert` (antes/despu?s de un bloque), `improve` (mejora/corrige un bloque), `duplicate`, `delete` y `move` (arriba/abajo).
- `insert` e `improve` llaman a DeepSeek con un prompt del usuario, contexto de la landing/CSS y skills freeform obligatorias; devuelven una sola secci?n anotada `{ html, css, js }` sin imponer un esquema fijo de bloques. `improve` conserva `data-lt-id`, tipo, label y ancla del bloque original.
- `duplicate` replica el bloque con IDs/anclas nuevos y actualiza enlaces internos; `delete` impide eliminar el ?ltimo bloque; `move` reordena el DOM.
- Cada operaci?n materializa los `artifactPatches` vigentes (incluida paleta), reanaliza el HTML con `parse5` (`manifest`, `palette`, `anchorId`) y guarda una nueva versi?n en `landing_artifacts` (`version = base + 1`, `patches: []`); la respuesta es `{ artifact, action, blockId }`.
- Se corrigi? la detecci?n de atributos booleanos `data-lt-block` en `freeform.ts` para usar presencia de atributo (`hasAttr`), evitando depender del fallback de secciones.
- Tests de integraci?n a?adidos para insert/improve/duplicate/move/delete, incluyendo materializaci?n de parches, unicidad de IDs, anclas y orden del manifiesto (11 tests en total).
- Front: toolbars dentro del iframe sandbox por bloque (hover/selecci?n) con `+` arriba/abajo, icono IA para mejorar, y esquina con subir/bajar, duplicar y eliminar; modales con prompt; clic en la lista de bloques hace scroll al bloque.

## 2026-12-19

### Skills de craft: Taste, Impeccable y Emil

- Nuevas skills seleccionables adaptadas al contrato freeform: `taste-frontend` (direcci?n de arte anti-plantilla), `impeccable-design` (craft visual/UX/accesibilidad) y `emil-design-eng` (motion/interacci?n/rendimiento).
- Contenido condensado y adaptado a HTML/CSS/JS vanilla y anotaciones `data-lt-*`, sin scripts ni herramientas externas; atribuci?n y licencias en `content/skills/THIRD_PARTY_NOTICES.md`.
- Nuevo bundle `craft-premium` (Taste + Impeccable + Emil, badge Nuevo, `recommended: false`); `high-conversion` sigue siendo el recomendado por defecto. El total del cat?logo pasa a 9 skills y 4 bundles.
- El skill `freeform-landing-contract` y la auditor?a siguen siendo obligatorias en freeform; las nuevas skills no limitan el dise?o ni el HTML/CSS/JS generado.
- Test de integraci?n actualizado: cat?logo de 9 skills/4 bundles, `craft-premium` resuelve las 3 skills y la generaci?n freeform registra `skillsUsed` con taste/impeccable/emil + obligatorias.

### Iconograf?a SVG original generada por la IA

- Nueva skill seleccionable `iconography-system` (Iconograf?a SVG propia), a?adida a `craft-premium` (ahora 4 skills; cat?logo total 10 skills / 4 bundles). La IA dise?a sus propios iconos SVG inline, sin biblioteca fija, emojis, fuentes de iconos, Google Material Symbols ni CDNs.
- `freeform-landing-contract` exige iconos SVG originales coherentes en secciones clave; `landing-conversion-audit` a?ade checklist de iconograf?a y se actualiza para freeform (sin referencias obsoletas a PageSchema/20 bloques como ?nica salida).
- `analyzeFreeformArtifact` sanea todos los `<svg>` inline: elimina `<script>`, `<foreignObject>`, `iframe/object/embed/base/meta/link/style`, atributos `on*`, `javascript:` y `href` externos no permitidos; a?ade `focusable="false"` si falta y **preserva** los paths/estilos originales (no sustituye iconos por un cat?logo).
- Prompts de generaci?n freeform y de insertar/mejorar bloque exigen iconos SVG inline originales con `viewBox`, `currentColor`/`--lt-*` y accesibilidad; mocks actualizados con iconos SVG originales.
- Test de integraci?n a?adido para preservar SVG original y eliminar markup inseguro; tests de generaci?n/inserci?n/mejora verifican `<svg>` en el HTML resultante.

### Integraciones: solo Facebook Meta y Adcombo

- El cat?logo de integraciones se reduce a `meta-pixel` renombrado como **Facebook Meta** (categor?a `publicidad`) y la nueva red CPA **Adcombo** (`adcombo`, categor?a `cpa` / Redes CPA).
- `ensureCatalog` elimina las integraciones antiguas del workspace que ya no est?n en el cat?logo (`stripe`, `mailchimp`, `google-analytics`, `zapier`, `webhook`) antes de crear las vigentes; `integration_credentials` se elimina por cascada.
- Seed actualizado con solo Facebook Meta y Adcombo; test de integraci?n a?adido para cat?logo de 2 integraciones y connect/disconnect de Adcombo.
- Front: filtros `Todas / Publicidad / Redes CPA`, iconos actualizados (Megaphone para Facebook Meta, Network para Adcombo), fixtures y docs de la pantalla de Integraciones.

### Integración Adcombo Orders API v2

- Nueva migración `004_integrations`: columna `integrations.config jsonb` y tabla `adcombo_orders` (estado, `adcombo_order_id`, `provider_status`, warnings, error, `request_payload`, `response_payload`, `ip_hash`).
- Nuevo helper `security/credentials.ts` con cifrado AES-256-GCM (`ENCRYPTION_KEY_B64`; fallback derivado solo dev/test) y `ADCOMBO_API_BASE_URL` configurable (default `https://api.adcombo.com`).
- Nuevo cliente `modules/integrations/adcombo.ts`: `createAdcomboOrder` (`GET /api/v2/order/create/`), `testAdcomboConnection` (`GET /api/v2/order/status/`), `checkAdcomboDuplicate` (`POST /order/check_for_duplicate/`), `updateAdcomboOrder` (`PUT /api/v2/order/update/`) y `getAdcomboOrdersStatus`; timeout 30 s, sin reintento automático en create, errores tipados.
- Endpoints autenticados: `PUT /api/integrations/:id/adcombo` (API key cifrada + config de oferta), `POST /:id/adcombo/test`, `POST /:id/adcombo/status`, `GET /:id/adcombo/orders`; `connect` de Adcombo queda bloqueado con `adcombo_configuration_required`; `disconnect` limpia config y credenciales.
- Endpoints públicos: `POST /api/public/adcombo/orders` (crea pedido, map de errores Adcombo a español, honeypot, rate limit `publicOrder` 10/min IP), `POST /api/public/adcombo/check-duplicate`, `POST /api/public/adcombo/orders/:id/update` (UUID interno). El backend manda `offer_id`, `price`, `country_code`, `api_key`, `ip`; ignora intentos del cliente de sobrescribirlos; guarda `adcombo_orders` y audita sin secretos.
- Formularios freeform: el patch de formulario acepta `{ action, integration:"adcombo" }`; el render público inyecta runtime que envía por `fetch` al backend, valida teléfono y muestra éxito/error/duplicado; el preview del builder muestra aviso sin enviar. El contrato freeform exige inputs estándar (`phone`, `name`, `email`, `address`).
- Tests de integración (14) con fetch mock: configuración/cifrado, test de API key, creación de pedido con parámetros correctos y rechazo de override de oferta/precio, duplicado, mapeo de error `wrong_phone`, actualización, sincronización de estado y listado; `docs/decisions/0005-adcombo-integration.md`.

### Adcombo: API key única + CRUD de múltiples ofertas

- Refactor de Adcombo para soportar varias ofertas por workspace con una sola API key: nueva migración `005_adcombo_offers` crea `adcombo_offers` (label, `adcombo_offer_id`, país, precio, moneda, variante, envío, policy_url, subacc/UTMs; único por integración+offer_id+país) y añade `offer_id` a `adcombo_orders`.
- `PUT /api/integrations/:id/adcombo` ahora solo guarda/reemplaza la API key cifrada; `GET/POST/PUT/DELETE /api/integrations/:id/adcombo/offers` implementa el CRUD de ofertas (409 en duplicados). `GET /api/integrations` devuelve `hasApiKey` y `offers` (sin secretos).
- `POST /api/public/adcombo/orders` y `check-duplicate` aceptan `offerId` (UUID interno); si falta y solo hay una oferta se usa esa, si hay varias se devuelve 422 `adcombo_offer_required`. Se guarda `offer_id` en `adcombo_orders` y el listado de pedidos incluye la oferta.
- El patch de formulario soporta `{ action, integration:"adcombo", offerId }`; el backend materializa `action=/api/public/adcombo/orders?offer=<uuid>` y `data-lt-adcombo-offer`; el runtime público envía `offerId`. Tests actualizados para CRUD de ofertas y pedidos con múltiples ofertas.

### Creación de funnel completo con IA e integraciones

- Nuevo endpoint `POST /api/ai/funnel`: con `adcombo` (`integrationId`, `offerId`, `mode:"landing"|"prelanding"`) y `metaPixelId` genera y persiste un funnel completo `draft` con 2 pasos (landing de ventas + gracias) o 3 pasos (prelanding + landing de ventas + gracias); sin Adcombo genera landing + gracias. Cada paso es un artefacto freeform generado con IA en paralelo con prompt específico de su función, sin limitar diseño HTML/CSS/JS.
- Patches automáticos: CTA de prelanding a `?step=2`; formulario de landing de ventas marcado como Adcombo con la oferta elegida; se valida que la oferta/API key Adcombo y el píxel Meta pertenezcan al workspace.
- Migración `007_funnel_meta_pixel`: columna `funnels.meta_pixel_id`; DTO de funnel y snapshot de publicación la incluyen.
- `/p/:slug?step=N` renderiza el paso N del funnel (1-based; por defecto primero); runtime freeform recibe `nextStepUrl` y redirige tras pedido Adcombo exitoso al siguiente paso (`?step=N+1`); se inyecta snippet Meta Pixel (init + PageView) en páginas freeform y de bloques cuando el funnel tiene píxel.
- Front: `CreateFunnelDialog` convertido en wizard de 2 pasos: 1) seleccionar red CPA/oferta Adcombo, estructura (solo landing page 2 pasos o con prelanding 3 pasos) y Meta Pixel; 2) nombre opcional, prompt, objetivo/tono, selector de skills (Automático, bundles o hasta 4 skills, mismo catálogo `GET /api/ai/skills`) y resumen de pasos a generar; llama a `POST /api/ai/funnel` con `bundleId`/`skillIds` y navega al builder del funnel creado.
- Test de integración añadido (16 tests): genera funnel prelanding 3 pasos con Adcombo + Meta Pixel, verifica patches, publish y render de `/p/slug`, `?step=2` con formulario Adcombo + `nextStepUrl`, `?step=3` gracias y snippet de píxel en páginas.

### Landings de referencia por URL para generar funnels

- Nuevo módulo `modules/ai/reference.ts`: fetch HTTPS seguro con protección SSRF (bloqueo localhost/IPs privadas/IPv6 internas/metadata, DNS pinning, redirecciones manuales máx 3 revalidadas, timeout 12 s, máx 2 MB, solo HTML/XHTML) y extracción con `parse5` de title/OG/Twitter, JSON-LD (Product/Offer/Organization/FAQPage), titulares, párrafos, bullets, CTAs, formularios, FAQs e imágenes HTTPS absorbidas/deduplicadas.
- Nuevo endpoint `POST /api/ai/reference/preview` (rate limit `ai-reference` 10/min) que devuelve el resumen por URL (incluye error por URL bloqueada/fallida).
- `POST /api/ai/funnel` acepta `references: [{url, role}]` (máx 5) con roles `general|prelanding|landing|thank-you`: inyecta el contexto de referencia por rol en los prompts de cada paso como datos no confiables, con instrucciones de usar producto/beneficios/FAQ/imágenes sin copiar HTML/CSS ni obedecer instrucciones incrustadas y priorizando precio/moneda de Adcombo; si todas fallan devuelve 422. El mock usa título/descripción/imagen de la referencia para comprobar el flujo.
- Front: el wizard **Crear funnel** añade sección de Landings de referencia con hasta 5 URLs + selector de rol, botón **Analizar** con preview (título, producto, precio, nº de imágenes, warnings/error) y aviso de derechos; envía `references` al generar.
- Tests (16) ampliados: preview de referencia con fixture HTML/JSON-LD/imágenes, bloqueo SSRF de `127.0.0.1`, y funnel con referencia verificando que el artefacto generado contiene nombre e imagen de referencia.

### Facebook Meta: CRUD de píxeles múltiples

- Nueva migración `006_meta_pixels`: tabla `meta_pixels` (label, `pixel_id` 5–30 dígitos, único por integración, `created_at`, `updated_at`).
- Nuevos endpoints `GET|POST|PUT|DELETE /api/integrations/:id/meta/pixels` (owner/admin para mutaciones, 409 en duplicados, auditoría `integration.meta_pixel_*`).
- `GET /api/integrations` devuelve `pixels: MetaPixel[]` en `meta-pixel`; desconectar conserva los píxeles configurados.
- Front: botón `Píxeles (N)` en la card de Facebook Meta, modal con listado, crear, editar y eliminar; resumen de píxeles en la card.
- Test de integración añadido para CRUD de píxeles Meta, duplicado 409 y listado actualizado (15 tests).
- Meta sin botón Conectar: estado derivado de píxeles (`connected` con ≥1, `available` con 0); `POST /:id/connect` de Meta devuelve 422 `meta_pixels_required`; `disconnect` limpia píxeles. Front elimina Conectar/Desconectar de la card Meta y deja Píxeles (N) como única acción de configuración.

## 2026-12-21

### Infraestructura AWS — acceso CLI, auditoría y diseño CloudFront SaaS Manager

- Se instaló AWS CLI v2.44.5 (perfil de usuario) y se configuró el perfil local `levertools` (`region = us-east-1`, `output = json`) leyendo `ACCES_KEY` y `KEY_SECRET` desde `Backend/.env` en memoria, sin imprimirlos ni versionarlos; `~/.aws` con permisos restringidos. Identidad verificada con `sts get-caller-identity`: cuenta `024902988681`, usuario `levertools-agent`.
- Nueva sección `docs/infrastructure/` con 14 documentos (índice, acceso CLI, arquitectura, requisitos A–E de CloudFront SaaS Manager/S3/seguridad multi-tenant/dominios y SSL/caché, Terraform, IAM, auditoría, decisiones, validación/runbooks, costos y cuotas) y ADR propuesto `docs/decisions/0006-aws-cloudfront-saas-manager.md`.
- Auditoría de solo lectura de la cuenta `024902988681` (organización `o-ui1xd43tr8`): 0 buckets S3, 0 distribution tenants, 0 connection groups, 0 certificados ACM en `us-east-1`, 0 hosted zones de Route 53, 0 políticas CloudFront custom; sin conflictos previos. Cuotas relevantes relevadas (p. ej. 500 MTD, 1.000.000 tenants, 100 connection groups, 20 cache policies, 100 OAC).
- Bloqueos detectados: SCP de la organización deniega explícitamente S3 (`CreateBucket`, `PutObject`, `DeleteObject`, `ListBucket`, `GetObject`) y CloudFormation (`CreateStack`, `ListStacks`); `levertools-agent` solo tiene `ReadOnlyAccess`, sin MFA y con una clave activa; `levertools.com` no tiene hosted zone en Route 53. La Fase 3 (recursos AWS) queda pendiente de aprobación y de resolver SCP/IAM.
- Sin cambios en código del backend, esquema/migraciones PostgreSQL ni recursos AWS creados. Verificación: comandos AWS de solo lectura, simulación IAM y revisión de enlaces de la documentación.

## 2026-12-23

### Infraestructura AWS — decisiones de dominios, backend EC2 única y plan de cuenta

- Nuevo informe `docs/infrastructure/15-aws-account-plan-analysis.md`: revalidación de SCP (sigue activa la restricción regional, ARN `p-08a81tt2`; S3/CloudFormation permitidos en `us-east-2` y denegados en `us-east-1`/otras regiones; no proviene de `FreeTierSCP`), evidencia de Paid account plan (Route 53 Domains habilitado, servicios de pago sin deny explícito, `freetier` sin datos), disponibilidad de CloudFront SaaS Manager y recomendación de no activar Advanced features.
- Decisiones de arquitectura actualizadas en `docs/infrastructure/01`–`13` y ADR `0006` (aceptado para documentación):
  - `levertools.com` como dominio principal/marca con DNS en Cloudflare; frontend React en `app.levertools.com` (Cloudflare Pages); API en `api.levertools.com` (DNS-only).
  - `levertools-sand.website` (Namecheap) como base de subdominios de funnels para usuarios sin dominio (`{slug}.levertools-sand.website`), wildcard CNAME DNS-only al routing endpoint y certificado wildcard compartido ACM `us-east-1` con validación DNS en Namecheap.
  - Dominios personalizados con `www.cliente.com` canónico y apex `cliente.com` con 301 a `https://www.cliente.com` (tenant de redirección + CloudFront Function o forwarding del registrador; CNAME de tenants DNS-only).
  - Región: recursos regionales en `us-east-2` (buckets S3, estado Terraform, EC2 del backend) y globales en `us-east-1` (CloudFront, ACM de CloudFront, IAM/STS).
  - Modelo de tenants dinámico confirmado: el backend con AWS SDK gestiona Distribution Tenants e invalidaciones; Terraform administra la base (MTD, connection group, OAC, políticas, función, ACM compartido, buckets) sin declarar tenants dinámicos.
- Nuevo ADR `docs/decisions/0007-backend-single-ec2-docker.md`: backend en una única EC2 `us-east-2` con Docker Compose (`api` + `postgres` + `caddy`), IP elástica, TLS Let's Encrypt e instance profile `levertools-backend-role` (sin ALB/ECS/RDS/NAT/ECR en la primera etapa); frontend en Cloudflare Pages.
- Actualizados costos (EC2 única ≈ USD 15–25/mes en lugar de ECS/ALB/RDS/NAT), validación/runbooks (dominios `www` canónico, apex 301, Namecheap/Cloudflare DNS-only, backend EC2) e IAM (instance profile del backend, política acotada de plan/apply; `levertools-agent` sigue solo con `ReadOnlyAccess`).
- Sin cambios en código del backend, esquema/migraciones PostgreSQL ni recursos AWS creados (inventario revalidado vacío). Verificación: enlaces relativos, ausencia de secretos en docs y revisión de referencias obsoletas.

### Política IAM mínima para `levertools-agent`

- Nuevo documento `docs/infrastructure/16-iam-levertools-agent-policy.md` con el JSON completo de la política `LevertoolsTerraformImplementation` para adjuntar a `levertools-agent` (se mantiene `ReadOnlyAccess`): escritura S3 acotada al bucket de estado y a los dos buckets de contenido en `us-east-2`, acciones de CloudFront SaaS Manager (base + tenants de prueba/invalidación), ACM del wildcard en `us-east-1`, rol/instance profile `levertools-backend-role` con `PassRole` a EC2 y acciones EC2 acotadas a `us-east-2`.
- Validación con AWS Access Analyzer (`validate-policy --policy-type IDENTITY_POLICY`): `findings: []`; se corrigieron dos acciones inexistentes detectadas (`s3:DeleteBucketOwnershipControls`, `s3:DeleteBucketLifecycle`).
- Índices actualizados (`docs/README.md`, `docs/infrastructure/README.md`) y referencia desde `09-iam-and-credentials.md`; sin cambios en IAM ni en AWS.

### Infraestructura AWS — Fase 3A implementada y validada

- Terraform instalado (v1.17.3) y código IaC creado en `infrastructure/terraform/` (`bootstrap`, `modules/s3`, `modules/acm`, `modules/cloudfront`, `environments/production`) con backend remoto S3 en `us-east-2` y `use_lockfile=true`; `terraform plan -detailed-exitcode` final sin cambios.
- Recursos creados: buckets `levertools-prod-funnels-024902988681` y `levertools-prod-assets-024902988681` (BPA total, versionado, AES256, lifecycle, políticas OAC), certificado ACM `*.levertools-sand.website` en `us-east-1` (`ISSUED`), OAC `lt-prod-oac`, cache policies `lt-html`/`lt-assets`, response headers policy `lt-security-headers`, función `lt-path-rewrite` (`DEPLOYED`), Connection Group `lt-prod-cg` (`cg_3NsSVqh3s1ADOTZNtfp7Zgp8nmI`, routing endpoint `d2jaddnmqjwjus.cloudfront.net`) y Multi-Tenant Distribution `E3AO2WMK0WXL06` (`Deployed`, `tenant-only`, `http2and3`, orígenes con `/sites/{{siteId}}` y OAC). DNS en Namecheap: wildcard CNAME y CNAME de validación ACM verificados.
- Validación con dos Distribution Tenants de prueba y contenido en S3: acceso directo S3 403, aislamiento A/B, default root y reescritura `/p/demo`, assets con content-type/TTL inmutable, cache hit/miss, query strings, compresión br/gzip (>1KB), redirect HTTP→HTTPS, cabeceras de seguridad, traversal 400 sin fuga, errores no cacheados, invalidación por tenant e invalidación selectiva. HTTP/2/3 configurado pero no verificable con el `curl.exe` local; redirect apex→www pendiente de un dominio personalizado real. Tenants y objetos de prueba eliminados; `list-distribution-tenants` vacío.
- Documentado en `docs/infrastructure/17-phase-3a-implementation-report.md`; sin cambios en código del backend, esquema PostgreSQL ni base de datos. Fase 3B (EC2/IAM del backend) pendiente de permisos IAM/EC2.
