# Fases 4 y 5 — Validación y runbooks

## 0. Precondiciones

- Fase 3 aplicada y aprobada (base Terraform + tenant(s) de prueba).
- `ROUTING_ENDPOINT` (del connection group), `MTD_ID`, `TENANT_A_ID`, `TENANT_B_ID`, dominios de prueba y nombres de buckets sustituidos por los valores reales.
- Perfil con permisos de lectura para pruebas (`levertools`; `ReadOnlyAccess` sirve para leer CloudFront/S3/ACM; para invalidaciones/crear pruebas se usa un perfil autorizado).
- DNS de `levertools-sand.website` en Namecheap y de `levertools.com` en Cloudflare accesibles para cargar registros (los CNAME de SaaS Manager y validación ACM son **DNS-only**).

## 1. Matriz de validación

| ID | Prueba | Comando / método | Resultado esperado |
| --- | --- | --- | --- |
| V01 | Identidad y recursos base | `aws cloudfront get-distribution --id $MTD_ID`; `aws cloudfront get-connection-group --id $CG_ID`; `aws cloudfront get-distribution-tenant --id $TENANT_A_ID` | Recursos `Deployed`; parámetro `siteId` correcto. |
| V02 | Acceso público directo a S3 bloqueado | `curl -sI https://$FUNNELS_BUCKET.s3.us-east-2.amazonaws.com/sites/$SITE_A/p/test/index.html` y asset equivalente | `403 Forbidden` (o sin respuesta 200). |
| V03 | Website endpoint deshabilitado | `curl -sI http://$FUNNELS_BUCKET.s3-website-us-east-2.amazonaws.com/` | Error (website hosting no configurado). |
| V04 | Bloqueo de listado | `aws s3 ls s3://$FUNNELS_BUCKET/sites/ --no-sign-request` | `AccessDenied`/`403`. |
| V05 | Sirve el tenant A por HTTPS | `curl -sS -D - https://$DOMAIN_A/ -o /tmp/a.html` | `200`, HTML de `SITE_A`, `content-type: text/html`, cabeceras de seguridad. |
| V06 | HTTPS obligatorio | `curl -sI http://$DOMAIN_A/` | `301/302` a `https://`. |
| V07 | Certificado y TLS | `curl -vI https://$DOMAIN_A/ 2>&1 \| grep -E 'subject\|issuer\|SSL connection'`; `openssl s_client -connect $DOMAIN_A:443 -servername $DOMAIN_A </dev/null` | Certificado cubre el dominio, cadena válida, TLS ≥1.2. |
| V08 | DNS | `dig +short $DOMAIN_A CNAME` (o `Resolve-DnsName`) | Apunta a `$ROUTING_ENDPOINT` (plataforma: wildcard de Namecheap; cliente: CNAME DNS-only). |
| V09 | Aislamiento A/B | `curl -s https://$DOMAIN_B/` y comparar con `SITE_B` | B devuelve solo contenido de `SITE_B`; nunca el de A. |
| V10 | Traversal y codificaciones | `curl --path-as-is -sI https://$DOMAIN_A/../sites/$SITE_B/index.html`, `/%2e%2e/sites/$SITE_B/`, `/%2e%2e%2f...`, `/..%2f...`, `//sites/...`, backslash | `400/403/404`; jamás `200` con contenido de B. |
| V11 | Host header / dominio no asociado | `curl -sI -H "Host: $DOMAIN_B" https://$DOMAIN_A/`; pedir un hostname no asociado al routing endpoint | No sirve contenido de otro tenant; dominio no asociado no responde con contenido. |
| V12 | Query strings no envenenan caché | `curl -sI "https://$DOMAIN_A/?utm_source=x"`; `curl -sI "https://$DOMAIN_A/?step=2"` | Mismo objeto (`x-cache: Hit` tras primer miss); no aparecen queries en peticiones al origen. |
| V13 | Cache HTML | Dos `curl -sI https://$DOMAIN_A/` seguidas | `cache-control: max-age=60` (o TTL efectivo 60 s); segunda `x-cache: Hit from cloudfront`. |
| V14 | Cache asset con hash | `curl -sI https://$DOMAIN_A/assets/<hash>.css` | `cache-control: max-age=31536000, immutable`; segunda petición `Hit`. |
| V15 | Publicación/actualización HTML | Subir HTML v1, luego v2 + `create-invalidation-for-distribution-tenant --id $TENANT_A_ID --paths "/p/test/index.html" "/p/test/"`; consultar | v2 visible tras invalidación (~segundos), sin invalidar `/assets/*`; assets siguen en `Hit`. |
| V16 | Errores no cacheados | Pedir `/no-existe.html` (404), luego subir el objeto y repetir | Primera `404`; segunda tras subir `200` sin esperar TTL; `error_caching_min_ttl` = 0. |
| V17 | Compresión | `curl -sI -H "Accept-Encoding: br" https://$DOMAIN_A/`; ídem `gzip` | `content-encoding: br` / `gzip` en HTML/CSS/JS. |
| V18 | CSS/JS/imágenes | Pedir `index.html`, `app.<hash>.css`, `runtime.<hash>.js`, imagen de assets | `200`, `content-type` correcto, bytes correctos, sin `text/html` en assets. |
| V19 | Cabeceras de seguridad | `curl -sI https://$DOMAIN_A/` | `strict-transport-security`, `x-content-type-options: nosniff`, `referrer-policy`, CSP/X-Frame-Options configurados. |
| V20 | OAC y permisos | Revisar política del bucket; intentar `s3:GetObject` con otro principal/usuario sin permiso | Política solo `cloudfront.amazonaws.com` + `AWS:SourceArn`; otros principals denegados. |
| V21 | HTTP/2/3 | `curl --http2 -sI https://$DOMAIN_A/`; `curl --http3 -sI https://$DOMAIN_A/` (si está habilitado) | HTTP/2 y HTTP/3 negociados; si HTTP/3 no está soportado, documentarlo. |
| V22 | Imagen de assets bucket | Subir imagen a `sites/$SITE_A/assets/...` y pedir `https://$DOMAIN_A/assets/...` | `200` desde assets bucket vía `/assets/*`. |
| V23 | Certificado gestionado de tenant | `aws cloudfront get-distribution-tenant --id $TENANT_A_ID` y `aws acm list-certificates --region us-east-1` | Certificado emitido, dominio `active`/tenant `Deployed`. |
| V24 | Tenant deshabilitado/eliminado | Baja de un tenant de prueba aprobada | Dominio deja de servirse; no afecta a otros tenants; sin recursos huérfanos. |
| V25 | Dominio personalizado `www` canónico y apex 301 | `curl -sI https://www.$CUSTOM_DOMAIN/`; `curl -sI "https://$CUSTOM_DOMAIN/p/x?utm=1"` | `www` devuelve `200` del `siteId` correcto; apex responde `301` con `Location: https://www.$CUSTOM_DOMAIN/p/x?utm=1` (o forwarding del registrador equivalente); sin bucles. |
| V26 | Plataforma no redirige a `www` | `curl -sI https://$SLUG.levertools-sand.website/` | `200`; **no** `301` a `www.*`; certificado wildcard válido. |
| V27 | Frontend/API (fase backend) | `curl -sI https://app.levertools.com/`; `curl -sI https://api.levertools.com/api/health` | `app` sirve la SPA desde Cloudflare; `api` responde JSON de salud 200 (vía Cloudflare proxied → Caddy en el origen con TLS Let's Encrypt). El access log de Caddy (`journalctl -u caddy`) debe mostrar `client_ip` = IP real del visitante, no la del edge de Cloudflare. |

> En Windows usar `curl.exe` (no el alias de PowerShell) para pruebas de path traversal, HTTP/3 y cabeceras. Guardar salidas relevantes (sin secretos) como evidencia en la fase de validación.

## 2. Runbook — alta de subdominio de plataforma (`slug.levertools-sand.website`)

1. Backend valida que el slug no exista, no esté reservado (`www`, `app`, `api`, `admin`, `mail`, `ftp`, etc.) y pertenezca al workspace; genera `siteId` (`site_<uuid>`).
2. Crear Distribution Tenant dinámico con `Domains=[slug.levertools-sand.website]`, `Parameters=[siteId=...]`, `ConnectionGroupId=$CG_ID`, sin certificado gestionado (hereda el wildcard compartido `*.levertools-sand.website`).
3. Esperar `Deployed`; el certificado compartido debe cubrir el dominio (wildcard ACM emitido).
4. DNS (Namecheap): el wildcard `*.levertools-sand.website CNAME $ROUTING_ENDPOINT` debe existir y ser **DNS-only**; no se requiere registro por subdominio. Mantener el CNAME de validación ACM de `*.levertools-sand.website` mientras ACM renueve.
5. Verificar HTTPS/HTTP 200 y que no haya redirección a `www`; guardar `siteId` en la base. No marcar activo hasta el chequeo end-to-end.

## 3. Runbook — alta de dominio personalizado (`www` canónico + apex 301)

### A. Normalización y tenant de contenido

1. Validar propiedad del dominio en el workspace. Normalizar: si el usuario ingresa `midominio.com` o `www.midominio.com`, el **hostname canónico es `www.midominio.com`**.
2. Crear tenant de contenido para `www.midominio.com` con el `siteId` del workspace; para dominios nuevos sin tráfico, `managed_certificate_request { validation_token_host = "cloudfront" }`; para migraciones con tráfico, `self-hosted` o certificado ACM propio en `us-east-1`.
3. Mostrar al usuario:
   - `www` → `CNAME $ROUTING_ENDPOINT` (DNS-only si usa Cloudflare).
   - Apex `@` → según la opción elegida (siguiente punto).
   - Registros de validación del certificado si aplican.

### B. Apex `cliente.com` → 301 a `https://www.cliente.com`

- **Opción gestionada (recomendada si el DNS admite ALIAS/ANAME/CNAME flattening)**: crear un tenant de redirección para el apex con el mismo `siteId` y su certificado (gestionado/ACM propio). La función `lt-path-rewrite` responde `301` a `https://www.<host><uri><query>` para hosts personalizados sin `www`, exceptuando `/.well-known/*`. El apex debe apuntar al routing endpoint mediante ALIAS/ANAME; en Route 53 se usa ALIAS A/AAAA; en Cloudflare, CNAME flattening (DNS-only).
- **Fallback**: el cliente configura *domain forwarding/URL redirect* en su registrador de `cliente.com` → `https://www.cliente.com`; no se crea tenant de apex. Verificar que el forwarding preserve path/query o documentar la limitación.
- Verificar que no haya bucles y que `https://www.cliente.com` sea el host canónico en URLs y `<link rel="canonical">`.

### C. Validación antes de `active`

- Certificado(s) emitidos y cubriendo los dominios; DNS propagado; `https://www.dominio` devuelve el contenido del `siteId` correcto; apex (si aplica) devuelve 301 a `https://www.dominio`; cabeceras de seguridad presentes; sin errores de certificado en `openssl s_client`.

### D. Migración con tráfico existente

1. Preferir certificado ACM propio en `us-east-1` o validación `self-hosted` (archivo en `/.well-known/pki-validation/...` o 301 al endpoint de validación).
2. Emitir certificado y crear tenant(s) sin cambiar DNS todavía (`enabled=false` o tenant de contenido primero).
3. Bajar TTL del DNS actual; cambiar `www` a `$ROUTING_ENDPOINT` y el apex a ALIAS/ANAME o forwarding.
4. Verificar TLS/contenido/301; activar tenant; monitorear errores 4xx/5xx; retirar la infraestructura anterior.

## 4. Runbook — publicar y revertir

### Publicar

1. Subir assets nuevos con hash (idempotente) a los buckets en `us-east-2`.
2. Subir HTML nuevos con `Cache-Control: public, max-age=60`.
3. Invalidar por tenant las rutas HTML modificadas (`create-invalidation-for-distribution-tenant --id $TENANT_ID`).
4. Registrar revisión/manifiesto; confirmar `200` y que los assets referenciados existen.

### Revertir publicación

1. Revisar la revisión anterior en PostgreSQL; volver a subir su HTML (los assets con hash siguen en S3).
2. Invalidar las mismas rutas HTML en el tenant.
3. Verificar contenido y no borrar assets hasta que ninguna revisión activa los use.

## 5. Runbook — despliegue y operación del backend en EC2 (fase posterior)

1. Aprovisionar la EC2 en `us-east-2` (Terraform `ec2-backend`: instancia, EBS, IP elástica, SG 80/443 + SSH restringido, instance profile `levertools-backend-role`).
2. Instalar Docker + Compose (user_data o documento de despliegue); copiar `docker-compose.yml` y el archivo de entorno con permisos `600` (secretos nunca en la imagen/repo).
3. Construir o descargar la imagen de la API; levantar `postgres` (volumen persistente EBS), `api` y `caddy`; ejecutar migraciones (`npm run db:migrate`) y seed si aplica.
4. DNS en Cloudflare: `api.levertools.com` tipo `A` → IP elástica, **proxied** (decisión 2026-12-27; antes DNS-only). Caddy emite certificado Let's Encrypt en el origen y confía en `CF-Connecting-IP` solo desde rangos de Cloudflare (`trusted_proxies`); Cloudflare SSL/TLS en Full (strict). Verificar la IP real en los logs de Caddy y con un pedido de prueba Adcombo.
5. Verificar `/api/health`, `/api/ready`, TLS y CORS desde `https://app.levertools.com`.
6. Respaldos: snapshots EBS periódicos + `pg_dump` programado; probar restauración. Configurar reinicio de contenedores y monitoreo básico (logs/health).
7. Actualizaciones: nuevo build de imagen + `docker compose up -d api`; migraciones compatibles hacia atrás; rollback a imagen anterior si falla.

## 6. Runbook — recuperación e incidentes

| Incidente | Acción |
| --- | --- |
| HTML obsoleto en caché | Verificar invalidación emitida y su estado; reenviar la invalidación del tenant con un `CallerReference` nuevo; el TTL de 60 s es respaldo. |
| 403 generalizado en el dominio | Revisar estado del tenant (`Deployed`, dominio activo), certificado, `origin_path`/`siteId`, política OAC y existencia del objeto. No abrir el bucket. |
| Bucle de redirección `www`/apex | Revisar la regla de la función (solo hosts personalizados sin `www`, excepción `/.well-known/*`) y el forwarding del registrador; verificar certificados de ambos hosts. |
| CNAME proxied en Cloudflare | Cambiar el registro del dominio del funnel a **DNS-only**; el proxy rompe el Host/SNI de SaaS Manager y la validación ACM. |
| Fuga entre tenants sospechada | Deshabilitar el tenant afectado (si aplica), revisar `origin_path`, logs de acceso y claves; rotar/invalidar; no eliminar evidencia; activar incidente. |
| Certificado no emitido | Revisar DNS/TXT, estado de validación; no recrear el tenant; cancelar solicitud pendiente antes de reintentar si expiró. |
| Dominio reclamado por otro recurso | No recrear; usar `UpdateDomainAssociation` o `OnDomainTakeover=allow` solo con aprobación y verificación de propiedad. |
| Bloqueo de estado de Terraform | Revisar lockfile en S3 (`<key>.tflock`) / DynamoDB; confirmar que no hay apply en curso; romper el lock solo con aprobación y tras verificar el estado real. |
| Pérdida de acceso IAM | Usar el rol de bootstrap/administración del proyecto; no crear usuarios con AdministratorAccess permanentes. |
| Borrado accidental de bucket | Buckets con `force_destroy=false`, versionado activo y estado remoto versionado; restaurar desde versiones/backup aprobado. |
| Caída de la EC2 del backend | Reiniciar instancia/contenedores; revisar logs y disco; restaurar volumen desde snapshot si es necesario; DNS a IP elástica permanece. |
| Eliminación de infraestructura | Orden: eliminar tenants (aprobado) → MTD/CG → OAC/políticas → EC2/EIP/EBS → vaciar/eliminar buckets solo con aprobación explícita. |

## 7. Runbook — rotación de credenciales

1. Crear credenciales nuevas (SSO/rol preferido; la EC2 usa instance profile, no aplica rotación de claves).
2. Actualizar el perfil local/roles y ejecutar una operación de lectura.
3. Desactivar la clave antigua de `levertools-agent`; verificar que no hay dependencias.
4. Eliminar la clave antigua y retirarla de `.env`/gestor de secretos.
5. Registrar fecha y responsable de la rotación.

## 8. Evidencia de cierre de Fase 4

Para declarar la infraestructura de publicación terminada deben pasar las pruebas críticas V01–V20, V23, V25 y V26; V21/V22/V24 se documentan como opcionales/complementarias según soporte. V27 corresponde a la fase backend. Guardar las salidas de los comandos (sin secretos) y actualizar esta matriz con resultados, fecha y responsable.

## Actualización 2026-12-23 — evidencia de integración y notas de runbook

- **Publicación real validada** contra AWS desde backend local en Docker con `PUBLISH_DRIVER=aws`: alta de funnel template (3 pasos), publish en ~28.7 s, HTML/step-2 vía `?step=2` y `/step-2/`, CSS/JS hasheados con tipos/TTL correctos, republicación con invalidación visible en la primera petición (~1.0 s), preflight CORS público 204 y limpieza total con `DELETE /api/funnels/:id` (~35.5 s, tenants vacíos y 0 objetos en S3). Detalle en [18-publishing-integration-report.md](18-publishing-integration-report.md).
- **Runbook de dominio actualizado**: `POST /api/domains` -> registros `CNAME www`, `ALIAS @`, `TXT _cf-challenge.<apex>` y `TXT _levertools.<apex>`; `POST /verify` crea un único tenant con `ManagedCertificateRequest cloudfront` y ambos dominios; activo solo cuando tenant `Deployed` y dominios `active`. Si el DNS no admite ALIAS/ANAME/flattening, crear con `redirectApex=false` y usar forwarding del registrador.
- **Nota de formularios en local**: una landing servida por HTTPS en CloudFront no puede enviar formularios a `http://localhost:3000` (mixed content); en producción configurar `PUBLIC_API_URL=https://api.levertools.com`. La API pública acepta CORS de cualquier tenant sin credenciales.
- El flujo real de dominio personalizado (certificado gestionado + apex 301) queda pendiente de ejecutar con un dominio de cliente accesible; los tests de integración lo cubren con el proveedor mock.

## Actualización 2026-12-25 — runbook de despliegue single EC2 (2 contenedores)

El runbook de la sección 5 se concreta en [`../requirements/12-ec2-single-instance-deployment.md`](../requirements/12-ec2-single-instance-deployment.md):

1. Aplicar Terraform `ec2-backend` (EC2 `us-east-2`, EBS, Elastic IP, SG, rol/instance profile `levertools-backend-role`).
2. Instalar Docker Engine + Compose y Caddy en el host; crear `/opt/levertools` con `docker-compose.yml`, `backend.env` y `postgres.env` con permisos `600`.
3. Levantar solo los 2 contenedores `postgres` y `api` (imagen `levertools-api:<tag>` + `postgres:19.0-alpine`); PostgreSQL sin puerto público y API en `127.0.0.1:3000`.
4. Ejecutar migraciones con `docker compose run --rm api node dist/db/migrate-cli.js`; restaurar dump si se migran datos.
5. Configurar Caddyfile (`trusted_proxies` con rangos de Cloudflare + `client_ip_headers CF-Connecting-IP`; `api.levertools.com { reverse_proxy 127.0.0.1:3000 { header_up X-Forwarded-For {client_ip} }; log }`) y systemd; DNS `A api` proxied a la Elastic IP en Cloudflare (SSL Full strict). Fuente: `Backend/deploy/Caddyfile`. Verificar en los logs de la API que `x-forwarded-for` es un único valor con la IP real (no `<ip>, <edge Cloudflare>`).
6. Desplegar el frontend en Cloudflare Workers Static Assets con `VITE_API_URL=https://api.levertools.com` y conectar `app.levertools.com`.
7. Configurar backup `pg_dump` + snapshots EBS, probar restauración y validar `/api/health`, `/api/ready`, TLS, login, OTP Resend y publicación de funnels.

No usar una dirección por defecto de EC2 para auth/cookies de producción; requiere HTTPS y same-site con `app.levertools.com`.
