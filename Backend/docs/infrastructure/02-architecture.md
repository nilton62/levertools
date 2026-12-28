# Arquitectura objetivo

## Resumen

LeverTools publica artefactos estáticos (HTML/CSS/JS e imágenes) en buckets S3 privados en **`us-east-2`** y los sirve con **Amazon CloudFront SaaS Manager**: una única **Multi-Tenant Distribution** como plantilla, un **Connection Group** que expone el routing endpoint y un **Distribution Tenant por dominio** conectado, gestionado dinámicamente por el backend. El backend corre en AWS sobre **una única instancia EC2 en `us-east-2`** con Docker Compose. El frontend React se sirve desde **Cloudflare Workers Static Assets** en `app.levertools.com`. El dominio principal es **`levertools.com`** (DNS en Cloudflare) y los funnels de usuarios sin dominio propio usan subdominios de **`levertools-sand.website`** (DNS en Namecheap).

## Diagrama

```text
CLOUDFLARE DNS — levertools.com (dominio principal/marca)
├─ app.levertools.com ─────────────► Cloudflare Workers Static Assets (React/Vite)
├─ api.levertools.com (A proxied Cloudflare) ─► Elastic IP de EC2 (us-east-2) [Caddy trusted_proxies → IP real]
│                                       └─ Caddy (443, Let's Encrypt)
│                                            ├─ api (contenedor Node/Express)
│                                            └─ postgres (contenedor + volumen EBS)
├─ www / apex levertools.com ──────► sitio de marca / redirección (fuera de esta infraestructura)
└─ registros de validación ACM (api.levertools.com, si se usara ALB) — no aplica: TLS en Caddy

NAMECHEAP DNS — levertools-sand.website (funnels de usuarios sin dominio)
├─ *.levertools-sand.website (DNS-only CNAME) ──► dxxxx.cloudfront.net (routing endpoint)
├─ CNAME de validación DNS ACM para *.levertools-sand.website
└─ (opcional) registros explícitos para subdominios del sistema si se usan

CLOUDFRONT SAAS MANAGER (global)
Connection Group lt-prod-cg (IPv6) ──► routing endpoint dxxxx.cloudfront.net
Distribution Tenant por dominio (dinámico, creado por backend vía AWS SDK)
  ├─ Plataforma: {slug}.levertools-sand.website  (cert wildcard compartido)
  ├─ Cliente: www.cliente.com (contenido, cert gestionado/ACM/self-hosted)
  └─ Cliente: cliente.com (redirección 301 → https://www.cliente.com; tenant + función o forwarding)
                 │
                 ▼
Multi-Tenant Distribution lt-prod-mtd (connection_mode = tenant-only)
  ├─ Behavior default / y *.html → funnels-origin (cache policy lt-html)
  ├─ Behavior /assets/* → assets-origin (cache policy lt-assets)
  ├─ CloudFront Function lt-path-rewrite: normaliza rutas y redirige apex personalizados a www
  ├─ Response Headers Policy lt-security-headers
  ├─ OAC lt-prod-oac (SigV4, siempre firmar, S3)
  └─ Parámetro obligatorio siteId → origin_path /sites/{{siteId}} en ambos orígenes
                 │                                   │
                 ▼                                   ▼
   ┌────────────────────────────┐      ┌────────────────────────────┐
   │ S3 us-east-2:              │      │ S3 us-east-2:              │
   │ levertools-prod-funnels-…  │      │ levertools-prod-assets-…   │
   │ sites/{siteId}/p/{slug}/…  │      │ sites/{siteId}/assets/…    │
   └────────────────────────────┘      └────────────────────────────┘
```

## Componentes e inventario

| Recurso | Nombre lógico | Propietario IaC | Región | Notas |
| --- | --- | --- | --- | --- |
| EC2 backend | `lt-prod-backend` | Terraform (fase posterior) | `us-east-2` | Una instancia con 2 contenedores Docker (`api` + `postgres`), Caddy en el host, IP elástica y volumen EBS. |
| Rol IAM del backend | `levertools-backend-role` | Terraform | global | Instance profile para S3 (`us-east-2`) y CloudFront SaaS Manager; sin claves estáticas. |
| Bucket funnels | `levertools-prod-funnels-024902988681` | Terraform | `us-east-2` | HTML/CSS/JS; privado; versionado; SSE-S3. |
| Bucket assets | `levertools-prod-assets-024902988681` | Terraform | `us-east-2` | Imágenes/recursos de usuario; privado; versionado; SSE-S3. |
| Bucket de estado Terraform | `levertools-tfstate-024902988681-us-east-2` | Bootstrap | `us-east-2` | Estado remoto cifrado y versionado. |
| Multi-Tenant Distribution | `lt-prod-mtd` | Terraform | global | Plantilla no enrutable; orígenes funnels y assets; parámetro `siteId`; behaviours y políticas. |
| Connection Group | `lt-prod-cg` | Terraform | global | IPv6 activado; expone `routing_endpoint`. |
| Origin Access Control | `lt-prod-oac` | Terraform | global | `s3`/`always`/`sigv4`; asociado a ambos orígenes. |
| Cache policy HTML | `lt-html` | Terraform | global | TTL corto, sin cookies/headers/query, gzip + brotli. |
| Cache policy assets | `lt-assets` | Terraform | global | TTL largo, sin cookies/headers/query, gzip + brotli. |
| Response headers policy | `lt-security-headers` | Terraform | global | HSTS, nosniff, Referrer-Policy, CSP base. |
| CloudFront Function | `lt-path-rewrite` | Terraform | global | Normaliza rutas HTML, rechaza traversal y redirige apex personalizados a `www` (excluye `*.levertools-sand.website` y `/.well-known/*`). |
| Certificado wildcard compartido | ACM `*.levertools-sand.website` | Terraform | ACM `us-east-1` | Validación DNS en Namecheap; heredado por tenants de plataforma. |
| Certificados de tenants | Gestionados por CloudFront / ACM propio | Backend (API) / manual | ACM `us-east-1` | Dominios personalizados; `self-hosted` o ACM propio en migraciones. |
| Distribution Tenants | `lt-{siteId}` (o por hostname) | Backend (AWS SDK) | global | Dinámicos; no declarados en Terraform. |
| Frontend | Cloudflare Workers Static Assets `app.levertools.com` | Cloudflare | — | React/Vite; DNS de `levertools.com` en Cloudflare. |
| DNS funnels de plataforma | Namecheap `levertools-sand.website` | Namecheap | — | Wildcard CNAME DNS-only + validación ACM. |

> La EC2, su IP elástica, security group, volumen EBS y rol de instancia se agregan en la fase de backend (Terraform `modules/ec2-backend`); no forman parte del primer apply de publicación. El frontend y los DNS se configuran en Cloudflare/Namecheap, fuera de AWS.

## Flujo de una petición de funnel

1. El visitante resuelve el hostname:
   - `{slug}.levertools-sand.website`: wildcard CNAME en Namecheap → routing endpoint.
   - `www.cliente.com`: CNAME en el DNS del cliente → routing endpoint.
   - `cliente.com` (apex): ALIAS/ANAME/forwarding según el proveedor → routing endpoint o redirección a `www`.
2. CloudFront termina TLS con el certificado del tenant (wildcard compartido, gestionado o ACM propio).
3. CloudFront identifica el **Distribution Tenant** por el dominio asociado (SNI/Host) y aplica su parámetro `siteId`. Un dominio no asociado no es servido.
4. La función `viewer-request` (`lt-path-rewrite`):
   - rechaza rutas con `..`, `%2e`, `%2f`, `%5c`, `\`, `//` o bytes nulos;
   - si el host es un dominio personalizado sin `www` (no termina en `.levertools-sand.website` y no empieza con `www.`), responde `301` a `https://www.<host><uri><query>` preservando el path; excepto `/.well-known/*` para no interferir con validaciones de certificado;
   - resuelve `/` y directorios a `index.html` y rutas sin extensión a `<ruta>/index.html`.
5. CloudFront selecciona el cache behavior:
   - `/assets/*` → `assets-origin` con `origin_path = /sites/{{siteId}}`, cache policy `lt-assets`.
   - Resto → `funnels-origin` con `origin_path = /sites/{{siteId}}`, cache policy `lt-html`.
6. La clave de caché es host/tenant + path normalizado; sin cookies, headers arbitrarios ni query strings.
7. CloudFront firma la petición a S3 con OAC (SigV4). S3 solo acepta `s3:GetObject` de `cloudfront.amazonaws.com` con `AWS:SourceArn` de la MTD.
8. La respuesta se cachea según la política; los errores no se cachean (`error_caching_min_ttl = 0`).

## Flujo de publicación (fase de integración del backend)

1. El backend renderiza el funnel a un snapshot con assets versionados por hash de contenido.
2. Verifica que el funnel pertenece al workspace y el dominio/tenant al workspace; construye las claves S3 server-side (`sites/{siteId}/p/{slug}/…`), nunca acepta claves del cliente.
3. Sube primero los assets con hash a los buckets de `us-east-2` (`Cache-Control` inmutable, Content-Type validado).
4. Sube los HTML con `Cache-Control: public, max-age=60`.
5. Invalida solo las rutas HTML modificadas usando `CreateInvalidationForDistributionTenant` con el ID del tenant.
6. Registra revisión y manifiesto en PostgreSQL para rollback y limpieza diferida.
7. Reintentos idempotentes; el HTML solo se actualiza cuando todos los assets referenciados existen.

## Aislamiento entre tenants

- Cada Distribution Tenant tiene un parámetro `siteId` obligatorio y único; el `origin_path` se deriva de ese parámetro en la plantilla (`/sites/{{siteId}}`). El visitante no puede cambiar `siteId` por request.
- No se usa un “pooled tenant” con wildcard compartido: cada dominio tiene su propio tenant, su propio prefijo S3 y su propia entrada de caché. El wildcard DNS de `levertools-sand.website` solo resuelve nombres; CloudFront solo sirve subdominios que tengan tenant configurado.
- No se concede `s3:ListBucket` a CloudFront; sin listado no se pueden enumerar claves de otro tenant.
- La redirección de apex a `www` solo aplica a hosts personalizados; `*.levertools-sand.website` nunca se redirige a `www`.

## Backend en AWS (decisión 2026-12-23)

- **Una sola EC2 en `us-east-2`** con **2 contenedores Docker**: `api` (Node/Express) y `postgres` (volumen EBS persistente); Caddy se instala en el host (systemd) para TLS Let's Encrypt de `api.levertools.com`.
- **IP elástica** y security group con 80/443 públicos y SSH restringido al administrador; sin ALB, ECS, RDS, NAT Gateway ni ECR en la primera etapa.
- **Instance profile** `levertools-backend-role` con permisos acotados a S3 (`us-east-2`, prefijo `sites/*`) y CloudFront (tenants dinámicos e invalidaciones por tenant).
- **Secretos** en archivo de entorno del host con permisos restringidos o Docker secrets (nunca en la imagen/repo). Variables relevantes: `SESSION_SECRET`, `CSRF_SECRET`, `BUILDER_IA_DEEPSEEK`, `ENCRYPTION_KEY_B64`, credenciales de PostgreSQL, `CORS_ORIGINS=https://app.levertools.com`, `PUBLIC_APP_URL=https://app.levertools.com`, `TRUST_PROXY=true`.
- **Frontend**: React/Vite desplegado manualmente por separado en Cloudflare (fuera del stack Docker/EC2); el DNS de `levertools.com` está en Cloudflare. `api.levertools.com` apunta con registro `A` proxied a la IP elástica: Caddy confía en `CF-Connecting-IP` solo desde rangos de Cloudflare (`trusted_proxies`) y reescribe `X-Forwarded-For`, de modo que pedidos Adcombo, rate limits y logs usan la IP real del cliente (ver requisito 12 §4.1, actualizado 2026-12-27).
- **Alternativa futura**: migrar a ECS Fargate + RDS Multi-AZ + ALB si se requiere alta disponibilidad o escalado horizontal (ADR 0007).

## Multiplicidad futura

- El backend lee IDs de configuración (`CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID`, `CLOUDFRONT_CONNECTION_GROUP_ID`, `CLOUDFRONT_ROUTING_ENDPOINT`, `CLOUDFRONT_PLATFORM_DOMAIN=levertools-sand.website`), no están hardcodeados.
- Agregar una segunda Multi-Tenant Distribution (por región/tier/aislamiento) implica registrar otro mapeo en configuración y crear tenants contra ese ID; no se modifica el esquema de publicación ni el frontend.

## Variables de entorno previstas (fase de integración)

No se agregan al código en esta etapa; quedan documentadas para cuando se apruebe la integración del backend:

| Variable | Uso |
| --- | --- |
| `AWS_REGION` | Región de S3/EC2/CloudFront (regionalmente `us-east-2`; ACM CloudFront en `us-east-1`). |
| `S3_FUNNELS_BUCKET` | Bucket de artefactos HTML/CSS/JS (`us-east-2`). |
| `S3_ASSETS_BUCKET` | Bucket de imágenes y recursos (`us-east-2`). |
| `CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID` | ID de la MTD activa. |
| `CLOUDFRONT_CONNECTION_GROUP_ID` | ID del connection group. |
| `CLOUDFRONT_ROUTING_ENDPOINT` | Endpoint DNS para CNAME de tenants. |
| `CLOUDFRONT_PLATFORM_DOMAIN` | `levertools-sand.website` (base de subdominios de usuarios). |
| `CORS_ORIGINS` | `https://app.levertools.com` (frontend en Cloudflare Workers Static Assets). |
| `PUBLIC_APP_URL` | `https://app.levertools.com`. |
| `TRUST_PROXY` | `1` detrás de Caddy; Caddy es el único salto de confianza y ya resuelve la IP real tras Cloudflare (`trusted_proxies` + `CF-Connecting-IP`). |

En la EC2 el backend usa el **instance profile** (sin `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` estáticas). Para desarrollo local se usa el perfil `levertools` o SSO.

## Riesgos y bloqueos abiertos

- **SCP regional**: S3/CloudFormation/EC2 solo se permiten en `us-east-2`; en `us-east-1` solo servicios globales. El diseño respeta esa separación; no se requiere editar la SCP.
- **IAM**: `levertools-agent` sigue con `ReadOnlyAccess`; la Fase 3 requiere un rol/política acotada de plan/apply. Ver [`09-iam-and-credentials.md`](09-iam-and-credentials.md).
- **DNS externo**: `levertools.com` en Cloudflare y `levertools-sand.website` en Namecheap; los registros (wildcard CNAME, validación ACM, A de `api`, Pages de `app`) se cargan en cada panel. Los CNAME de CloudFront SaaS Manager deben ser **DNS-only**, nunca proxied.
- **Verificación de SaaS Manager**: la creación efectiva de MTD/tenants en la cuenta actual se valida en Fase 3 con permisos IAM acotados.
- **WAF/Origin Shield/Anycast/logging v2**: fuera del alcance inicial.

## Actualización 2026-12-25 — despliegue single EC2 con 2 contenedores

- La fuente de verdad operativa es [`../requirements/12-ec2-single-instance-deployment.md`](../requirements/12-ec2-single-instance-deployment.md).
- La EC2 de producción ejecuta exactamente 2 contenedores Docker (`api` + `postgres:19.0-alpine`); Caddy corre como servicio del host para TLS y reverse proxy. El frontend React se despliega en Cloudflare Workers Static Assets en `app.levertools.com`.
- `api.levertools.com` es un registro `A` proxied en Cloudflare hacia la Elastic IP (decisión 2026-12-27; IP real resuelta en Caddy); no se usa el hostname por defecto de EC2 para producción con auth/cookies.
