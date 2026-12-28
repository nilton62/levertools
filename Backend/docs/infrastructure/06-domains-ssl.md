# Requisito D — Dominios y SSL

## Mapa de dominios y hostnames

| Hostname | Propósito | Dónde se sirve | DNS / TLS |
| --- | --- | --- | --- |
| `levertools.com` (apex/`www`) | Dominio principal/marca | Sitio de marca o redirección (fuera de esta infraestructura) | DNS en **Cloudflare**; TLS Cloudflare. |
| `app.levertools.com` | Aplicación React/Vite (builder, dashboard, auth) | **Cloudflare Workers Static Assets** | DNS en Cloudflare; TLS gestionado por Cloudflare. |
| `api.levertools.com` | API Node/Express + PostgreSQL | **EC2 única en `us-east-2`** con Caddy + Docker Compose | Registro `A` DNS-only en Cloudflare → IP elástica; TLS en Caddy con Let's Encrypt (no ACM). |
| `{slug}.levertools-sand.website` | Funnels de usuarios sin dominio propio | CloudFront SaaS Manager (un Distribution Tenant por slug) | DNS en **Namecheap**: wildcard CNAME DNS-only al routing endpoint + validación DNS del certificado ACM wildcard. TLS con certificado wildcard compartido ACM `us-east-1`. |
| `www.cliente.com` | Dominio personalizado de usuario (hostname canónico de contenido) | CloudFront SaaS Manager (Distribution Tenant de contenido) | CNAME del cliente al routing endpoint (DNS-only); certificado gestionado por CloudFront o ACM/self-hosted. |
| `cliente.com` (apex) | Redirección 301 a `https://www.cliente.com` | Tenant de redirección + CloudFront Function, o forwarding en el registrador | ALIAS/ANAME/flattening al routing endpoint (o forwarding); certificado para HTTPS del apex si hay tenant de redirección. |
| `slug.levertools.com` u otros subdominios de la marca | **No** se usan para funnels de usuarios | — | No crear wildcard `*.levertools.com` hacia el funnel routing endpoint. |

- El dominio de plataforma para funnels es **`levertools-sand.website`**, no `levertools.com`.
- El wildcard `*.levertools-sand.website` cubre solo un nivel de subdominio (p. ej. `cliente.levertools-sand.website`, no `a.b.levertools-sand.website`). No cubre el apex `levertools-sand.website`.
- `levertools.com` y `app.`/`api.` tienen registros explícitos en Cloudflare; el wildcard de `levertools-sand.website` está en otra zona DNS (Namecheap) para evitar cualquier captura de subdominios de la marca.

## DNS y certificados por tipo de hostname

### 1. Frontend `app.levertools.com` (Cloudflare Workers Static Assets)

- El dominio `levertools.com` está en Cloudflare DNS; conectar `app.levertools.com` al Worker de Cloudflare (Workers custom domain / CNAME según el panel de Cloudflare).
- TLS gestionado por Cloudflare Workers; no se crea certificado ACM ni distribución CloudFront para la app.
- El frontend en producción usará `VITE_API_URL=https://api.levertools.com` (fase de despliegue; no se modifica código en esta etapa).

### 2. API `api.levertools.com` (EC2 + Caddy)

- Registro DNS en Cloudflare: `api` tipo `A`, valor **IP elástica de la EC2**, **proxied** (nube naranja) — decisión actual del 2026-12-27, ver "Actualización 2026-12-27" al final. El origen (Caddy) solo confía en `CF-Connecting-IP` cuando el peer es de un rango oficial de Cloudflare (`trusted_proxies`), de modo que `req.ip` sigue siendo la IP real del visitante.
- TLS: Caddy obtiene y renueva automáticamente certificados Let's Encrypt en el origen (el certificado del borde lo gestiona Cloudflare; modo SSL/TLS **Full (strict)**).
- No se usa ACM ni ALB en la primera etapa (ADR 0007). Si en el futuro se migra a ALB, se usará ACM regional en `us-east-2` con validación DNS en Cloudflare.
- El backend debe configurarse con `CORS_ORIGINS=https://app.levertools.com`, `PUBLIC_APP_URL=https://app.levertools.com`, `TRUST_PROXY=1` y cookies same-site; `app.levertools.com` y `api.levertools.com` comparten el dominio registrable `levertools.com`.
- La IP real del cliente es necesaria para pedidos Adcombo (`req.ip`), rate limiting y logs. Con Cloudflare proxied se garantiza con `trusted_proxies` + `client_ip_headers CF-Connecting-IP` en `Backend/deploy/Caddyfile` (ver requisito 12 §4.1); no basta con `TRUST_PROXY=1` a secas porque Express tomaría la IP del edge de Cloudflare (bug detectado y corregido el 2026-12-27).

### 3. Funnels de plataforma `*.levertools-sand.website` (Namecheap)

Registros en **Namecheap → Advanced DNS**:

| Tipo | Host | Valor | Notas |
| --- | --- | --- | --- |
| CNAME | `*` | `<routing-endpoint>` (p. ej. `dxxxx.cloudfront.net`) | **DNS-only**; Namecheap no usa proxy Cloudflare. Verificar que Namecheap permita el host `*` al configurar. |
| CNAME | El host que indique ACM | El valor que indique ACM | Validación DNS del certificado wildcard `*.levertools-sand.website`; dejar el registro mientras ACM renueve. |

- **Certificado**: ACM `us-east-1` con SAN `*.levertools-sand.website` (opcionalmente también `levertools-sand.website` si se quiere servir el apex, aunque el apex no se usa para funnels). No se puede usar ACM DNS-validated sin agregar el CNAME de validación en Namecheap; ACM renueva automáticamente mientras el registro permanezca.
- **Apex `levertools-sand.website`**: no se usa para funnels; no requiere tenant. Si se quiere redirigir al sitio de marca, hacerlo con forwarding en Namecheap o registro explícito.
- **Subdominios reservados**: si en el futuro se usan subdominios del sistema bajo `levertools-sand.website`, crear registros explícitos para que el wildcard no los envíe a CloudFront; el backend debe reservar slugs (`www`, `app`, `api`, `admin`, `mail`, `ftp`, etc.).
- El certificado wildcard compartido de la MTD se asocia a la plantilla; los tenants de plataforma lo heredan sin solicitar certificado gestionado por tenant.

### 4. Dominios personalizados de usuarios: `www` canónico + apex 301

Flujo de producto al conectar un dominio (el usuario escribe `midominio.com` o `www.midominio.com`):

1. **Normalizar**: el hostname canónico es siempre `www.<dominio-raíz>` (p. ej. `www.midominio.com`). No se admiten otros subdominios personalizados en esta etapa; para eso están los subdominios de plataforma o una futura ampliación.
2. **Tenant de contenido** para `www.midominio.com` con el `siteId` del workspace; el sitio se sirve en `https://www.midominio.com`. Certificado gestionado por CloudFront (`managed_certificate_request`, `ValidationTokenHost=cloudfront` para dominios nuevos sin tráfico) o ACM propio/`self-hosted` en migraciones.
3. **Apex `midominio.com` → 301 a `https://www.midominio.com`** (preservando path y query):
   - **Opción gestionada (recomendada si el DNS lo permite)**: crear un **tenant de redirección** para `midominio.com` con el mismo `siteId`; la función `lt-path-rewrite` detecta hosts personalizados sin `www` (no terminados en `.levertools-sand.website`) y responde `301` a `https://www.<host><uri><query>`, excepto `/.well-known/*` para no interferir con la validación del certificado. Requiere que `midominio.com` resuelva al routing endpoint mediante **ALIAS en Route 53** o **ALIAS/ANAME/CNAME flattening** del proveedor; un CNAME estándar no se permite en apex. El tenant de redirección necesita un certificado que cubra el apex (gestionado por CloudFront o ACM propio).
   - **Fallback**: el cliente configura en su registrador *domain forwarding/URL redirect* de `midominio.com` → `https://www.midominio.com`; la plataforma solo necesita el tenant de contenido de `www`. En este caso no se crea tenant de apex ni certificado de apex en CloudFront.
4. **DNS que se muestra al usuario**:
   - `www` → `CNAME <routing-endpoint>` (obligatorio; DNS-only si el proveedor es Cloudflare).
   - `@`/apex → `ALIAS/ANAME <routing-endpoint>` (si se usa tenant de redirección) o forwarding en el registrador.
   - Registros de validación que entregue CloudFront/ACM si el certificado gestionado los requiere.
   - Si el proveedor del cliente es Cloudflare, el CNAME debe quedar **DNS-only**; con proxy naranja CloudFront no ve el Host/SNI original y falla el ruteo por tenant y la validación.
5. **Validación antes de `active`**: certificado emitido, DNS propagado, `https://www.dominio` devuelve el contenido del `siteId` correcto, `http(s)://dominio` responde 301 a `https://www.dominio` sin bucles, y cabeceras de seguridad presentes.
6. **URLs canónicas**: el backend genera URLs y `<link rel="canonical">` con `https://www.<dominio>`; no debe haber enlaces que apunten al apex para evitar saltos innecesarios.

## Certificados: resumen

| Uso | Método | Región | Validación / renovación |
| --- | --- | --- | --- |
| `app.levertools.com` (Cloudflare Workers Static Assets) | TLS de Cloudflare | — | Automática |
| `api.levertools.com` (EC2 + Caddy) | Let's Encrypt vía Caddy | — | Automática (HTTP-01/TLS-ALPN), requiere 80/443 y DNS correcto |
| `*.levertools-sand.website` (MTD compartida) | ACM wildcard | `us-east-1` | DNS CNAME en Namecheap; renovación automática de ACM |
| `www.cliente.com` (tenant de contenido) | Certificado gestionado por CloudFront (`managed_certificate_request`) o ACM/self-hosted | ACM `us-east-1` | `cloudfront` (HTTP token servido por CloudFront) o `self-hosted`/DNS ACM |
| `cliente.com` (tenant de redirección) | Gestionado por CloudFront o ACM propio | ACM `us-east-1` | Igual que el anterior; `/.well-known/*` exento de la redirección 301 |

- Solo puede haber **una solicitud de certificado gestionado pendiente por tenant**; cancelar la anterior antes de pedir otro cambio.
- Los certificados gestionados son propiedad de la cuenta, solo usables con CloudFront, no exportables; CloudFront gestiona la renovación.
- Certificados ACM propios para CloudFront deben estar en `us-east-1`.
- Dominios wildcard personalizados solo si los cubre la MTD o un certificado ACM propio válido.

## Estados de aprovisionamiento y reintentos (backend, fase posterior)

| Estado | Significado | Siguiente paso |
| --- | --- | --- |
| `requested` | Dominio validado como propio del workspace; sin tenant. | Crear tenant de contenido (`www`) y, si aplica, de redirección (apex). |
| `provisioning_tenant` | Alta de tenant(s) en curso; esperar `Deployed`. | Consultar estado del tenant. |
| `pending_certificate` | Certificado gestionado en validación o pendiente. | Esperar emisión; si expira, reintentar tras cancelar la solicitud pendiente. |
| `pending_dns` | Falta CNAME de `www`, ALIAS/forwarding del apex o registros de validación. | Mostrar instrucciones exactas; reintentar con backoff. |
| `pending_verification` | DNS propagado; faltan comprobaciones de ownership/DNS y 301 de apex. | Verificar TLS, HTTP 200 del contenido correcto y 301 del apex. |
| `active` | Dominio verificado, tenant(s) desplegados y sirviendo el contenido correcto. | Operación normal. |
| `failed` | Error recuperable/no recuperable. | Guardar causa; reintentar con backoff; alertar; nunca marcar activo sin verificación. |
| `deleting` / `deleted` | Baja de tenant(s)/dominio. | Confirmar eliminación y liberar `siteId` solo cuando no queden dominios activos asociados. |

- Idempotencia: no duplicar tenants por dominio; consultar existentes antes de crear; un fallo de red no debe dejar reintentos creando huérfanos.
- Un dominio **activo no se puede desactivar** en CloudFront; para bajas, eliminar el tenant (con aprobación) o moverlo con `UpdateDomainAssociation`/`OnDomainTakeover=allow` en una migración aprobada.
- Mientras el dominio esté activo no puede asociarse a otro recurso de CloudFront; validar duplicados antes de aceptar una conexión.

## Migraciones con tráfico existente

1. Preferir ACM propio o validación `self-hosted` para emitir el certificado antes de cambiar DNS.
2. Crear tenant de contenido (`www`) y, si aplica, de redirección (apex) sin tocar el DNS actual.
3. Bajar TTL del DNS actual; cambiar `www` a `<routing-endpoint>` y el apex a ALIAS/ANAME o forwarding.
4. Validar TLS, contenido, 301 del apex y cabeceras antes de retirar la infraestructura anterior.
5. `OnDomainTakeover=allow` solo si se toma un dominio de otro CloudFront y con aprobación documentada.

## Errores frecuentes y recuperación

| Error | Causa probable | Acción |
| --- | --- | --- |
| Certificado no emitido | DNS no apunta al routing endpoint o falta validación | Revisar DNS/registros de validación; no recrear el tenant; reintentar verificación. |
| 403 en el dominio | Tenant no desplegado, dominio no activo, OAC/política incorrecta o falta objeto | Revisar estado del tenant, política OAC y clave S3. |
| Bucle de redirección `www`/apex | Función o forwarding mal configurados | Revisar regla de función (solo hosts sin `www.`), regla del registrador y certificados. |
| CNAME rechazado en apex | Proveedor no permite CNAME en raíz | Usar ALIAS/ANAME/flattening o forwarding; documentar. |
| Wildcard CNAME no resuelve | Namecheap no aceptó `*` o conflicto con otro registro | Revisar Advanced DNS; usar registros específicos por subdominio si hiciera falta. |
| Dominio reclamado por otro recurso CloudFront | Dominio activo en otro tenant/distribución | `UpdateDomainAssociation` o takeover aprobado; nunca duplicar. |

## Actualización 2026-12-23 — implementación real elegida

- **Un solo tenant por dominio personalizado** con dominios `[www.cliente.com, cliente.com]` (o solo `www` si `redirectApex=false`) y `ManagedCertificateRequest { ValidationTokenHost: "cloudfront" }`. El backend no usa ACM directo para dominios de clientes; CloudFront emite y renueva el certificado gestionado del tenant.
- **Registros DNS que entrega la API** (`dnsRecords`):
  - `CNAME www -> d2jaddnmqjwjus.cloudfront.net` (DNS-only en Cloudflare).
  - `ALIAS @ -> d2jaddnmqjwjus.cloudfront.net` y `TXT _cf-challenge.cliente.com -> d2jaddnmqjwjus.cloudfront.net` cuando `redirectApex=true`. El TXT es necesario para que CloudFront verifique control del apex configurado con ALIAS.
  - `TXT _levertools.cliente.com = lt-verify=<token>` para la verificación propia del backend.
- **Verificación** (`POST /api/domains/:id/verify`): comprueba TXT/CNAME/apex (timeouts de 5 s), crea el tenant con el parámetro `siteId=site_dom_<uuid>` y deja el dominio en `verifying` hasta que el tenant está `Deployed` y ambos dominios `active`; si falta DNS devuelve `error` con mensaje específico y es reintentable.
- **Apex 301**: la función `lt-path-rewrite` redirige cualquier host personalizado sin `www.` (excepto `/.well-known/*`) a `https://www.<host><uri><query>`; los subdominios de plataforma nunca redirigen. Si el DNS del cliente no soporta ALIAS/ANAME/flattening, se crea con `redirectApex=false` y se usa forwarding del registrador.
- **Baja**: el backend deshabilita el tenant, espera, obtiene el ETag actual, lo elimina, limpia `sites/{siteId}/` y despublica funnels asignados. Los fallos de AWS son reintentables y no dejan la DB marcada como borrada antes de completar la limpieza externa.
- **Pendiente de validación real**: no se ejecutó todavía el flujo completo con un dominio de cliente real (emisión de certificado gestionado + apex 301); los tests de integración cubren el flujo con proveedor mock y la validación real de subdominios de plataforma sí se ejecutó.

## Actualización 2026-12-23 — subdominios de plataforma desde la app

- `POST /api/domains` con `domainType=platform` crea un subdominio de `levertools-sand.website` sin registros DNS adicionales: el wildcard CNAME de Namecheap y el certificado ACM compartido ya existen; el backend crea el Distribution Tenant con el parámetro `siteId = site_dom_<uuid>` y sin `ManagedCertificateRequest`.
- Los labels reservados (`www`, `app`, `api`, `admin`, etc.), los hostnames duplicados y los slugs de funnels activos se rechazan para evitar colisiones con tenants automáticos. El endpoint `verify` sirve para refrescar el estado mientras el tenant se despliega o si quedó `verifying`.

## Actualización 2026-12-25 — frontend en Workers y API en EC2

- El frontend se sirve con Cloudflare Workers Static Assets en `app.levertools.com`; el API está en `api.levertools.com` con registro `A` hacia la Elastic IP de la EC2 y TLS Let's Encrypt en Caddy del host.
- La EC2 de producción ejecuta 2 contenedores Docker (`api` + `postgres`); Caddy no es contenedor. Ver [`../requirements/12-ec2-single-instance-deployment.md`](../requirements/12-ec2-single-instance-deployment.md).

## Actualización 2026-12-27 — `api.levertools.com` proxied en Cloudflare con IP real

- **Decisión**: `api.levertools.com` queda **proxied** en Cloudflare (nube naranja) para añadir WAF/rate limiting de edge, mitigación DDoS y ocultar la IP del origen. Prevalece sobre la indicación anterior de DNS-only.
- **Problema detectado**: con Cloudflare proxied y `TRUST_PROXY=1` sin `trusted_proxies` en Caddy, Express tomaba la IP del edge de Cloudflare (EE. UU.) como `req.ip`; Adcombo recibía esa IP en el campo `ip` del pedido.
- **Solución (Opción 2)**: en `/etc/caddy/Caddyfile` (fuente `Backend/deploy/Caddyfile`) bloque global `servers { trusted_proxies static <rangos oficiales de Cloudflare IPv4/IPv6>; client_ip_headers CF-Connecting-IP }`, `reverse_proxy 127.0.0.1:3000 { header_up X-Forwarded-For {client_ip} }` y `log` en el site. Caddy solo acepta `CF-Connecting-IP` desde peers de Cloudflare y reenvía a Express un `X-Forwarded-For` con la IP real; Express con `TRUST_PROXY=1` obtiene la IP real. Conexiones directas al origen con cabeceras falseadas usan la IP TCP real.
- **`header_up X-Forwarded-For {client_ip}` es imprescindible**: sin él, `reverse_proxy` añade la IP del peer (edge de Cloudflare) al final del `X-Forwarded-For` y Express toma esa IP de EE. UU. Los logs de la API confirmaron el fallo (`xff = 179.6.35.155, 104.22.86.181`) y la corrección (`xff = 179.6.35.155`).
- **Verificado en la EC2**: petición vía Cloudflare → logs de la API `x-forwarded-for = 179.6.35.155` (un solo valor); petición directa con `CF-Connecting-IP: 1.2.3.4` y `X-Forwarded-For: 1.2.3.4` falseados → la API recibe `179.6.35.155` (IP TCP real). Los pedidos Adcombo antiguos conservan la IP previa; los nuevos usan la IP real.
- **Requisitos operativos**: Cloudflare SSL/TLS en **Full (strict)**; actualizar los rangos si Cloudflare los cambia; pendiente restringir el SG 80/443 a Cloudflare y/o Authenticated Origin Pulls, y activar reglas WAF/rate limiting/Bot Fight Mode en Cloudflare.
