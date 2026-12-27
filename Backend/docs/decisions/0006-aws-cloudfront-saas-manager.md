# ADR 0006 — Publicación de funnels con CloudFront SaaS Manager y Terraform

- **Estado**: aceptado para documentación (2026-12-23); implementación (Fase 3) pendiente de permisos IAM acotados
- **Fecha**: 2026-12-21 (actualizado 2026-12-23)
- **Área**: infraestructura / publicación / seguridad multi-tenant
- **Relacionado**: `docs/infrastructure/02-architecture.md`, `03-cloudfront-saas-manager.md`, `04-s3-publishing.md`, `05-security-multitenant.md`, `06-domains-ssl.md`, `07-cache-performance.md`, `08-terraform-iac.md`, `09-iam-and-credentials.md`, `10-audit-report.md`, `11-design-decisions.md`, `15-aws-account-plan-analysis.md`, `decisions/0007-backend-single-ec2-docker.md`

## Contexto

LeverTools genera landings y funnels estáticos (HTML/CSS/JS e imágenes) que deben servirse en subdominios de plataforma para usuarios sin dominio y en dominios personalizados de clientes, con HTTPS automático, buena latencia, aislamiento entre workspaces y bajo costo. El backend Node.js/Express + PostgreSQL renderiza/publica las páginas; falta la capa de almacenamiento y distribución en AWS. La cuenta `024902988681` está vacía de recursos de esta arquitectura, tiene Paid account plan y una SCP administrada por AWS que restringe las acciones regionales a `us-east-2` (la región seleccionada del proyecto); `levertools.com` está en Cloudflare y `levertools-sand.website` en Namecheap.

## Decisión

- Usar **CloudFront SaaS Manager** con **una Multi-Tenant Distribution** (`lt-prod-mtd`), **un Connection Group** (`lt-prod-cg`) y **un Distribution Tenant por dominio conectado** con el parámetro obligatorio `siteId`. Los tenants son **dinámicos**: los gestiona el backend con AWS SDK; Terraform solo administra la base y no declara tenants en su estado.
- Servir desde **dos buckets S3 privados en `us-east-2`** (funnels y assets) mediante **OAC** con `origin_path = /sites/{{siteId}}` en ambos orígenes; sin acceso público, sin `ListBucket` y con política condicionada por `AWS:SourceArn` de la MTD.
- Cache policies propias: `lt-html` (TTL corto, sin cookies/headers/query, compresión) y `lt-assets` (TTL largo para assets versionados); función `viewer-request` `lt-path-rewrite` que normaliza rutas, rechaza traversal y redirige el apex de dominios personalizados a `www` (excluyendo `*.levertools-sand.website` y `/.well-known/*`); response headers policy de seguridad; errores sin cachear.
- Publicación: assets con hash primero, HTML al final, invalidación dirigida por tenant (`CreateInvalidationForDistributionTenant`) y manifiesto de revisión en PostgreSQL para rollback y limpieza.
- **Dominios**: `levertools.com` es el dominio principal/marca (DNS en Cloudflare); frontend React en `app.levertools.com` (Cloudflare Pages); API `api.levertools.com` en la EC2 del backend. Los funnels de usuarios sin dominio usan `{slug}.levertools-sand.website` (DNS en Namecheap, wildcard CNAME al routing endpoint y certificado wildcard compartido `*.levertools-sand.website` en ACM `us-east-1`). Los dominios personalizados tienen `www.cliente.com` como hostname canónico de contenido y el apex `cliente.com` redirige 301 a `https://www.cliente.com` mediante tenant de redirección + función o forwarding del registrador. Los CNAME de SaaS Manager y la validación ACM son DNS-only.
- Certificados: ACM wildcard compartido `*.levertools-sand.website` en `us-east-1` para tenants de plataforma; certificados gestionados por CloudFront (`managed_certificate_request`) para dominios personalizados nuevos; `self-hosted` o ACM propio para migraciones. `api.levertools.com` usa TLS Let's Encrypt en Caddy sobre la EC2 (sin ALB/ACM).
- **Terraform ≥ AWS provider 6.28.0** administra la base (S3, OAC, políticas, función, MTD, connection group, ACM compartido, IAM/EC2 del backend); el **backend con AWS SDK** administra tenants dinámicos e invalidaciones. Estado remoto en S3 en `us-east-2` (versionado, cifrado, bloqueo con S3 lockfile o DynamoDB); sin credenciales en el repo.
- **Regiones**: recursos regionales en `us-east-2` (buckets S3, estado Terraform, EC2 del backend); servicios globales en `us-east-1` (CloudFront, ACM de CloudFront, IAM/STS). No se requiere modificar la SCP ni activar Advanced AWS features.
- IAM de mínimo privilegio: perfiles/roles separados para lectura, plan, apply y publicación; sin `AdministratorAccess`; la EC2 del backend usa instance profile `levertools-backend-role` (sin claves estáticas).
- Backend en AWS: **una sola EC2 en `us-east-2`** con Docker Compose (`api` + `postgres` + `caddy`), según [`0007`](0007-backend-single-ec2-docker.md).

## Alternativas

- **Una distribución estándar por dominio**: rechazada por costo operativo y duplicación de configuración; SaaS Manager existe para este caso.
- **Un solo tenant wildcard “pooled” para todos los subdominios**: rechazado porque compartiría prefijo de origen y caché; un tenant por dominio mantiene el aislamiento en CloudFront y usa cuotas sobradas (1M de tenants).
- **Un solo bucket S3**: más simple, pero mezcla HTML mutable con assets inmutables y tipos de contenido; se prefieren dos buckets.
- **CloudFormation/CDK**: sin ventaja sobre Terraform; la SCP regional bloquea CloudFormation fuera de `us-east-2` y el backend igualmente necesita SDK para tenants dinámicos.
- **Administrar tenants con Terraform**: rechazado porque el alta de dominios ocurre en tiempo de ejecución desde la aplicación; crearía conflicto de ownership.
- **Invalidar `/*` en cada publicación**: rechazado por impacto en caché y costo; se invalida solo HTML por tenant.
- **WAF/Origin Shield/Anycast en la primera fase**: diferidos por costo; AWS WAF con CloudFront no está disponible sin Advanced features.
- **Usar `levertools.com` o un wildcard `*.levertools.com` para funnels**: rechazado; `levertools.com` queda para la marca/app/API y los funnels de plataforma cuelgan de `levertools-sand.website`.

## Consecuencias

- La Fase 3 está bloqueada solo por IAM: `levertools-agent` tiene únicamente `ReadOnlyAccess`; hay que adjuntar una política acotada de plan/apply (S3 en `us-east-2`, CloudFront global, ACM en `us-east-1`, EC2/EBS/EIP/SG/IAM instance profile). La SCP regional no impide el diseño si se respeta `us-east-2`/`us-east-1`.
- El DNS de `levertools.com` está en Cloudflare y el de `levertools-sand.website` en Namecheap: la validación del wildcard ACM y los registros de tenants se cargan en esos paneles, siempre DNS-only.
- Cada tenant de cliente queda 1:1 con un hostname (contenido `www` y, si aplica, redirección apex) y un `siteId` opaco; el backend orquesta creación, espera de estados, certificados e invalidaciones con idempotencia.
- Los HTML tienen hasta 60 s de caché más invalidación dirigida; los assets con hash quedan inmutables.
- La CSP base debe ser compatible con el HTML libre generado y Meta Pixel; se valida en Fase 4.
- Costo esperado inicial bajo (CloudFront/S3 ≈ $0–6/mes en lanzamiento/crecimiento) más la EC2 del backend (≈ $15–25/mes); ver [`13-costs-and-quotas.md`](../infrastructure/13-costs-and-quotas.md).
- La integración del backend (envío a S3, creación de tenants, invalidaciones) es un cambio posterior con su propia aprobación; no se modifica el backend en esta etapa.

## Disparadores de revisión

- Si el costo o la latencia de la invalidación por tenant deja de ser aceptable → evaluar punteros versionados/KVS.
- Si se necesita aislamiento enterprise por cliente → evaluar múltiples Multi-Tenant Distributions o connection groups dedicados (la configuración del backend ya está desacoplada por IDs).
- Si se incorporan WAF/Origin Shield/Anycast o logging v2 → actualizar diseño, costos y este ADR (WAF requeriría Advanced features).
- Si AWS cambia el esquema de Terraform para SaaS Manager o la condición `AWS:SourceArn` de OAC → ajustar el módulo y registrar la evidencia.
- Si se decide servir los funnels de plataforma bajo `levertools.com` o cambiar de proveedor DNS → actualizar certificados, wildcard y este ADR.
