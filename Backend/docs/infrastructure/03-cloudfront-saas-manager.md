# Requisito A — CloudFront SaaS Manager

Documentación oficial consultada el 2026-12-21. No confundir una **Multi-Tenant Distribution** con una distribución estándar: la primera es una plantilla no enrutable que exige un **Connection Group** y uno o más **Distribution Tenants** para servir tráfico.

## Recursos y configuración

### 1. Multi-Tenant Distribution (`lt-prod-mtd`)

Plantilla compartida por todos los tenants. Configuración propuesta:

| Propiedad | Valor propuesto | Motivo |
| --- | --- | --- |
| Nombre / comentario | `lt-prod-mtd` | Convención por entorno. |
| `enabled` | `true` | Plantilla activa. |
| `connection_mode` | `tenant-only` (automático, no se define) | Una MTD no tiene routing endpoint propio ni se sirve directamente. |
| `default_root_object` | `index.html` | Raíz de sitio estático. |
| `http_version` | `http2and3` (a verificar en el esquema del provider al implementar) | HTTP/2 y HTTP/3 en el borde. |
| `viewer_certificate` | ACM `arn:aws:acm:us-east-1:024902988681:certificate/<shared-wildcard>` + `sni-only` + `TLSv1.2_2021` | Certificado compartido heredado por tenants de plataforma. Los tenants con dominio propio pueden sobrescribirlo con certificado gestionado o ACM propio. |
| `tenant_config.parameter_definition` | `siteId` (string, `required = true`) | Único parámetro que alimenta `origin_path` de ambos orígenes. |
| `restrictions` | georestricción `none` | Sin bloqueo geográfico inicial. |
| WAF | Sin Web ACL inicial | Opcional futuro (WAF v2); implicaría costo adicional. |
| Logging | Pendiente de fase posterior (estándar v2) | Multi-tenant no admite logging estándar legacy. |

**Orígenes**

| Origin ID | Bucket | `origin_path` | OAC |
| --- | --- | --- | --- |
| `funnels-origin` | `levertools-prod-funnels-024902988681` (regional S3 domain) | `/sites/{{siteId}}` | `lt-prod-oac` |
| `assets-origin` | `levertools-prod-assets-024902988681` (regional S3 domain) | `/sites/{{siteId}}` | `lt-prod-oac` |

- El parámetro `siteId` se define en la MTD y es **obligatorio** en cada Distribution Tenant.
- En la plantilla, `origin_path` usa la sintaxis de parámetros de SaaS Manager (`/sites/{{siteId}}`; el escape exacto en HCL se valida con `terraform providers schema` y la consola). El valor de `siteId` es un identificador opaco generado por el backend (p. ej. `site_<uuid>`), nunca un hostname ni un valor enviado por el visitante.
- Los parámetros solo se permiten en `origin domain name` y `origin path`; no se usan parámetros para rutas arbitrarias por request.

**Cache behaviors**

| Orden | Path pattern | Origen | Cache policy | Notas |
| --- | --- | --- | --- | --- |
| 1 | `/assets/*` | `assets-origin` | `lt-assets` | Imágenes y recursos de usuario. |
| Default | `*` (incluye `/` y `*.html`) | `funnels-origin` | `lt-html` | HTML, CSS y JS renderizados. |

- `allowed_methods`: `GET`, `HEAD`. `cached_methods`: `GET`, `HEAD`.
- `viewer_protocol_policy`: `redirect-to-https`.
- `compress = true`; compresión Gzip y Brotli habilitada en las cache policies.
- `response_headers_policy_id = lt-security-headers`.
- `function_association` `viewer-request` → `lt-path-rewrite` en el behavior default (ver [`07-cache-performance.md`](07-cache-performance.md)).
- Sin `origin_request_policy` que reenvíe headers, cookies o query strings: la clave de caché es host/tenant + path normalizado.
- `forwarded_values` y TTLs directos no están soportados en multi-tenant: la política de caché es obligatoria.

### 2. Connection Group (`lt-prod-cg`)

- Recurso `aws_cloudfront_connection_group` con nombre `lt-prod-cg`, `enabled = true`, `ipv6_enabled = true`.
- Expone el **routing endpoint** (`dxxxx.cloudfront.net`); todos los CNAME/ALIAS de tenants apuntan a este endpoint (no a un dominio de distribución estándar).
- Sin Anycast static IP list inicialmente (costo y complejidad innecesarios al inicio).
- Se usa un connection group **propio** con nombre determinista para IaC; CloudFront crea además un connection group por defecto al crear la MTD, que no se usa y no se puede eliminar. Si se prefiere, puede usarse el default; el diseño elige el custom para trazabilidad y para poder aislar tenants en el futuro por grupos (p. ej. ante DDoS).
- No se puede eliminar un connection group mientras tenga tenants asociados.

### 3. Distribution Tenants (dinámicos)

Un tenant por dominio conectado (`hostname`), gestionado por el **backend mediante AWS SDK** en fase posterior, no por Terraform:

| Campo | Valor |
| --- | --- |
| `Name` | `lt-<siteId>` o nombre único derivado de `siteId` (inmutable; validar longitud/patrón del API). |
| `DistributionId` | ID de `lt-prod-mtd` (desde configuración). |
| `ConnectionGroupId` | ID de `lt-prod-cg`. |
| `Domains` | El hostname conectado: plataforma `{slug}.levertools-sand.website`; cliente `www.cliente.com` (contenido) y, si aplica, `cliente.com` (tenant de redirección a `www`). `levertools.com` no se usa para funnels de usuarios. |
| `Parameters` | `siteId = <siteId del workspace/dominio>`. |
| `Enabled` | `true` una vez listo el dominio (se puede crear con `false` durante migraciones). |
| `ManagedCertificateRequest` | Para dominios personalizados sin tráfico: `ValidationTokenHost=cloudfront`. Para migraciones: `self-hosted` o certificado ACM propio en `Customizations.Certificate.Arn`. |
| `Customizations` | WAF/geo opcionales por tenant; `OnDomainTakeover=allow` solo en migraciones aprobadas. |

Reglas de modelado:

- `siteId` es inmutable durante la vida del tenant. Si un dominio cambia de workspace, se crea/actualiza un tenant nuevo con el `siteId` correcto y se retira el anterior con aprobación; nunca se reutiliza un prefijo ajeno.
- Varios hostnames del mismo workspace pueden compartir el mismo `siteId` si sirven el mismo contenido; cada hostname sigue teniendo su propio Distribution Tenant y certificado. El backend debe validar la propiedad del dominio y del workspace antes de asociar el `siteId`.
- Los tenants de **plataforma** (`*.levertools-sand.website`, dominio en Namecheap) usan el certificado wildcard compartido de la MTD (no requieren certificado gestionado por tenant) y heredan el wildcard ACM `*.levertools-sand.website`. Los tenants de **dominio personalizado** usan `managed_certificate_request` o un certificado ACM propio; el canónico es `www.cliente.com`; el apex `cliente.com` se atiende con un tenant de redirección + función (301 a `https://www.cliente.com`) o con forwarding del registrador (ver [`06-domains-ssl.md`](06-domains-ssl.md)).
- `wait_for_deployment = true` en Terraform para recursos gestionados por IaC; en el backend se debe esperar el estado `Deployed` y el estado del dominio (ownership y DNS) antes de marcar un dominio como activo.
- Capacidad: hasta 1.000.000 de distribution tenants por cuenta y 1.000.000 por connection group (cuota actual; ver [`13-costs-and-quotas.md`](13-costs-and-quotas.md)).

## Limitaciones conocidas de las Multi-Tenant Distributions

Verificadas en la documentación del provider y de AWS:

- No se sirven directamente ni tienen endpoint propio; requieren connection group + tenants.
- No admiten `aliases`, `PriceClass`, `is_ipv6_enabled` (se configura en el connection group), `anycast_ip_list_id` ni `continuous_deployment_policy_id` en la distribución multi-tenant.
- No admiten TTLs directos ni `forwarded_values`: obligan a usar cache policies (y origin request policies si se necesitan).
- Solo admiten certificados ACM (no IAM); para CloudFront deben residir en `us-east-1`.
- Solo WAF v2 (no WAF clásico).
- No admiten OAI/trusted signers legacy; se usa OAC/trusted key groups.
- Logging estándar legacy no soportado; usar la versión estándar v2 o mecanismos posteriores.
- Un dominio activo en un tenant **no se puede desactivar ni cambiar a inactivo**; para moverlo a otro recurso se usa `UpdateDomainAssociation` o `OnDomainTakeover=allow` en una migración controlada.
- Solo puede existir **una solicitud de certificado pendiente por tenant**; antes de pedir otro certificado hay que cancelar el pendiente.
- No se puede eliminar un connection group con tenants asociados ni una MTD con tenants/caché asociados sin limpiar primero.

## Herramientas y soporte

- **Terraform AWS Provider ≥ 6.28.0** (verificado en registry 2026-12-21): incluye `aws_cloudfront_multitenant_distribution`, `aws_cloudfront_connection_group` y `aws_cloudfront_distribution_tenant` (con `domain`, `parameter`, `customizations`, `managed_certificate_request`, `wait_for_deployment`). La versión exacta se fija y se valida el esquema con `terraform providers schema -json` antes de escribir el módulo.
- **AWS CLI v2.44.5** soporta los comandos de SaaS Manager (`create-connection-group`, `create-distribution-tenant`, `create-distribution` con `ConnectionMode`/`TenantConfig`) — verificado con `--generate-cli-skeleton`.
- **Frontera de ownership**: Terraform gestiona la base (MTD, connection group, OAC, buckets, políticas, función, IAM, certificado compartido). El backend gestiona los **tenants dinámicos** y las invalidaciones con el SDK de CloudFront. Terraform no declara los tenants dinámicos en su estado para evitar que dos herramientas administren el mismo recurso; los tenants de prueba creados por Terraform o CLI durante la validación se eliminan o se documentan como excepción.

## Decisiones cerradas y verificaciones pendientes de Fase 3

Cerradas (2026-12-23):

- Dominio base de plataforma: **`levertools-sand.website`** (DNS en **Namecheap**) con wildcard `*.levertools-sand.website` y certificado compartido ACM `us-east-1`;
- `levertools.com` queda para marca/app/API (`app.levertools.com` en Cloudflare Pages, `api.levertools.com` en la EC2) y no se usa para funnels de usuarios;
- dominios personalizados con `www` canónico y apex 301;
- tenants dinámicos gestionados por el backend; Terraform solo administra la base.

A verificar al implementar:

1. Esquema exacto de `tenant_config` y `origin_path` con parámetros en HCL (`{{siteId}}` vs escape) según el provider instalado.
2. Si `http_version = "http2and3"` está soportado en `aws_cloudfront_multitenant_distribution`; si no, HTTP/2 por defecto y evaluar Connection Function/feature posterior.
3. Validación del certificado compartido: cargar el CNAME que entregue ACM en Namecheap y esperar `ISSUED` antes de asociarlo a la MTD.
4. Creación real de MTD/tenant con IAM acotado en Fase 3 para confirmar CloudFront SaaS Manager en la cuenta actual.
