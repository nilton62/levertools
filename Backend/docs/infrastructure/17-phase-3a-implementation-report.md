# 17 — Fase 3A: implementación y validación de la base de publicación

- **Fecha**: 2026-12-23
- **Cuenta AWS**: `024902988681`
- **Regiones**: recursos regionales en `us-east-2`; CloudFront y ACM en `us-east-1` (servicios globales/ACM de CloudFront)
- **Estado**: **Fase 3A completada y validada** (S3 + CloudFront SaaS Manager + ACM + OAC + Connection Group + MTD). **Fase 3B (backend EC2/IAM) pendiente** de permisos IAM/EC2.

## Recursos creados (Terraform)

Código en `infrastructure/terraform/`:

- `bootstrap/main.tf` — bucket de estado remoto; estado migrado a `s3://levertools-tfstate-024902988681-us-east-2/bootstrap/terraform.tfstate`.
- `modules/s3` — buckets funnels y assets (BPA, ownership, versionado, SSE-S3, lifecycle).
- `modules/acm` — certificado wildcard compartido en `us-east-1`.
- `modules/cloudfront` — OAC, cache policies, response headers policy, Function, Connection Group y Multi-Tenant Distribution.
- `environments/production` — composición, bucket policies OAC y outputs; backend remoto en `s3://levertools-tfstate-024902988681-us-east-2/levertools/production/terraform.tfstate` (`use_lockfile = true`).
- `terraform plan -detailed-exitcode` final: **No changes** (sin drift).

| Recurso | Identificador / ARN | Región | Notas |
| --- | --- | --- | --- |
| Bucket de estado | `levertools-tfstate-024902988681-us-east-2` | `us-east-2` | Versionado, SSE-S3, BPA total, política TLS; `prevent_destroy = true`. |
| Bucket funnels | `levertools-prod-funnels-024902988681` (`arn:aws:s3:::levertools-prod-funnels-024902988681`) | `us-east-2` | BPA total, versionado, AES256, lifecycle; dominio regional `levertools-prod-funnels-024902988681.s3.us-east-2.amazonaws.com`. |
| Bucket assets | `levertools-prod-assets-024902988681` (`arn:aws:s3:::levertools-prod-assets-024902988681`) | `us-east-2` | BPA total, versionado, AES256, lifecycle; dominio regional `levertools-prod-assets-024902988681.s3.us-east-2.amazonaws.com`. |
| Certificado ACM | `arn:aws:acm:us-east-1:024902988681:certificate/bd8ad485-ed69-4460-a8af-2d688b2df8b1` (`*.levertools-sand.website`) | `us-east-1` | **ISSUED**; validación DNS en Namecheap. |
| OAC | `lt-prod-oac` (`E3MM2A4830DIMJ`) | global | S3, `always`, `sigv4`; usado por ambos orígenes. |
| Cache policy HTML | `lt-html` (`39e639cb-27b9-4797-9360-be32ba6b3561`) | global | Min 0 / Default 60 / Max 300 s; sin cookies/headers/query; gzip+brotli. |
| Cache policy assets | `lt-assets` (`9c8cdb42-eac3-4e22-a5ad-5c236411dbf1`) | global | Min 0 / Default 86400 / Max 31536000 s; sin cookies/headers/query; gzip+brotli. |
| Response headers policy | `lt-security-headers` (`84c0b36e-9349-4fd7-8cf5-4cece280048f`) | global | HSTS, nosniff, Referrer-Policy, X-Frame-Options SAMEORIGIN, CSP base. |
| CloudFront Function | `lt-path-rewrite` (`arn:aws:cloudfront::024902988681:function/lt-path-rewrite`) | global | `DEPLOYED` y asociada a ambos behaviors; normaliza rutas, rechaza traversal y redirige apex personalizados a `www`. |
| Connection Group | `lt-prod-cg` (`cg_3NsSVqh3s1ADOTZNtfp7Zgp8nmI`, ARN `arn:aws:cloudfront::024902988681:connection-group/cg_3NsSVqh3s1ADOTZNtfp7Zgp8nmI`) | global | `Deployed`, IPv6 activado, routing endpoint **`d2jaddnmqjwjus.cloudfront.net`**. |
| Multi-Tenant Distribution | `E3AO2WMK0WXL06` (`arn:aws:cloudfront::024902988681:distribution/E3AO2WMK0WXL06`) | global | `Deployed`, `connection_mode=tenant-only`, `http_version=http2and3`, cert wildcard, orígenes `funnels-origin` y `assets-origin` con `origin_path=/sites/{{siteId}}` y OAC, parámetro `siteId` obligatorio. |
| Bucket policies OAC | `levertools-prod-funnels-024902988681` y `levertools-prod-assets-024902988681` | `us-east-2` | Deny HTTP + Allow `s3:GetObject` a `cloudfront.amazonaws.com` sobre `sites/*` con `AWS:SourceArn` = ARN de la MTD; sin `ListBucket`. |

## DNS en Namecheap (activo y verificado)

En `levertools-sand.website` → Advanced DNS:

| Tipo | Host | Valor | Estado |
| --- | --- | --- | --- |
| CNAME | `_3f7250efe39d8370d80103fcfa23b18f` | `_00d4d76b7ffc7d5e8cd4f5328483cedf.wzccmgtwzk.acm-validations.aws` | Verificado; ACM `ISSUED`. Mantener para renovación. |
| CNAME | `*` | `d2jaddnmqjwjus.cloudfront.net` | Verificado (resolución de subdominios de prueba al routing endpoint). |

- No se crearon subdominios reservados ni registros para el apex; `levertools.com`/`app.levertools.com`/`api.levertools.com` quedan fuera de esta zona.

## Validación ejecutada (Fase 4 — base)

Con dos Distribution Tenants de prueba (`qa-a-...levertools-sand.website` y `qa-b-...levertools-sand.website`, parámetros `siteId` distintos) y contenido de prueba en S3 (HTML, CSS, JS, PNG en `sites/{siteId}/...`):

| Prueba | Resultado |
| --- | --- |
| MTD / Connection Group / Function desplegados | `Deployed` / `DEPLOYED`; MTD `tenant-only`, `http2and3`; orígenes con OAC y `/sites/{{siteId}}`. |
| Buckets S3: BPA, versionado, AES256 | Todos `true` / `Enabled` / `AES256`; lifecycle configurado. |
| Acceso directo a S3 | `403` en raíz y en objetos concretos de funnels y assets (`https://...s3.us-east-2.amazonaws.com/sites/...`). |
| Resolución DNS y TLS | Subdominios de prueba resuelven por CNAME al routing endpoint; certificado wildcard válido (sin `-k`). |
| Tenant A y Tenant B por HTTPS | `200`; A devuelve `QA TENANT A`, B devuelve `QA TENANT B` (aislamiento de contenido y de assets CSS: A `SITE_A`, B `SITE_B`). |
| Default root object y reescritura | `/` → `index.html`; `/p/demo` → `/p/demo/index.html` (`200`, `DEMO PATH A`). |
| Assets | CSS `text/css`, JS `application/javascript`, PNG `image/png`, todos `200` desde assets bucket vía behavior `/assets/*`. |
| Cache HTML | Primera petición `X-Cache: Miss`, segunda `Hit`; `Cache-Control: public, max-age=60`. |
| Cache assets | `Cache-Control: public, max-age=31536000, immutable`; segunda petición `Hit`. |
| Query strings | `/?utm_source=x` y `/?step=2` devuelven el mismo objeto cacheado (`Hit`), sin entradas separadas. |
| Compresión | HTML >1 KB: `Content-Encoding: br` (175 bytes) y `gzip` (234 bytes). Los objetos <1 KB no se comprimen (umbral de CloudFront). |
| HTTP → HTTPS | `301 Moved Permanently` con `Location: https://...`. |
| Cabeceras de seguridad | HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, CSP y `X-Frame-Options` presentes en respuestas. |
| Path traversal / cruce de prefijo | `/../sites/{siteB}/...`, `/%2e%2e/...`, `/..%2f...`, `//sites/...` → `400`; `/sites/{siteB}/index.html` en dominio A → `403`; en ningún caso contenido de B. |
| Host header con dominio B sobre URL A | CloudFront rutea por Host al tenant B (contenido público de B); cada tenant mantiene su propia caché. No hay fuga de contenido privado porque solo se publica contenido público por diseño. |
| Subdominio no asociado | Falla el handshake TLS (sin tenant configurado); no sirve contenido de otro tenant. |
| Objeto inexistente | `403` con `X-Cache: Error from cloudfront` (**no cacheado**); al subir el objeto, la siguiente petición devuelve `200` sin esperar TTL. |
| Publicación/actualización + invalidación | Se subió HTML v2 y se ejecutó `create-invalidation-for-distribution-tenant` (`/` e `/index.html`): v2 visible en la primera comprobación posterior; los assets con hash siguen en caché. |
| HTTP/2 y HTTP/3 | Configurado `http_version=http2and3` en la MTD. La negociación cliente no se pudo verificar con el `curl.exe` local (libcurl sin HTTP/2/3); queda pendiente comprobar con navegador/cliente compatible. |
| Redirección apex → `www` (dominios personalizados) | Código de la Function desplegado y revisado, pero no se ejercitó en Fase 3A porque los subdominios de plataforma no redirigen y aún no hay un dominio personalizado conectado. Se valida al conectar el primer dominio de cliente. |

### Limpieza de recursos de prueba

- Se deshabilitaron y eliminaron los dos Distribution Tenants de prueba (`delete-distribution-tenant`); `list-distribution-tenants` quedó vacío.
- Se eliminaron todos los objetos y versiones de prueba en `sites/site_qa_*` de ambos buckets (0 versiones/delete markers restantes).
- La base queda sin tenants de clientes; el wildcard DNS y el certificado compartido permanecen listos para los tenants que cree el backend.

## IAM utilizado

`levertools-agent` tiene adjuntas `AmazonS3FullAccess`, `CloudFrontFullAccess`, `AWSCertificateManagerFullAccess` y `ReadOnlyAccess` (sin `AdministratorAccess`, sin políticas inline). Esto fue suficiente para la Fase 3A (los permisos de la política acotada de [`16-iam-levertools-agent-policy.md`](16-iam-levertools-agent-policy.md) no se adjuntaron como inline; las políticas full access cubren S3/CloudFront/ACM).

## Pendiente — Fase 3B / siguientes pasos

1. **Permisos IAM y EC2** para el backend: `levertools-agent` no tiene `iam:CreateRole`/`PassRole` ni acciones EC2 (simulación `implicitDeny`). Agregar los bloques `BackendInstanceRole`, `PassBackendRoleToEC2` y `BackendEC2Write` de [`16-iam-levertools-agent-policy.md`](16-iam-levertools-agent-policy.md) o equivalentes acotados.
2. Crear el módulo Terraform `ec2-backend` (EC2 en `us-east-2`, EBS, IP elástica, security group, instance profile `levertools-backend-role`, Docker Compose `api`+`postgres`+`caddy`), desplegar el backend y configurar `api.levertools.com` (DNS-only en Cloudflare → IP elástica) + `app.levertools.com` en Cloudflare Pages.
3. Integrar el backend con S3/CloudFront (publicación, tenants dinámicos, invalidaciones) usando `levertools-backend-role`; actualizar variables de entorno del backend.
4. Validaciones diferidas: HTTP/2/3 con navegador, redirección apex→`www` con un dominio personalizado real, flujo de certificado gestionado de tenant y flujo de dominio personalizado completo.
5. Configurar spend limit/Budgets en AWS Settings (Paid plan).
