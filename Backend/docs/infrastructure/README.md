# Infraestructura AWS — Publicación de funnels con CloudFront SaaS Manager

Documentación de diseño, auditoría, operación y validación de la infraestructura de publicación estática de LeverTools. Esta sección es la fuente de verdad previa a la implementación y se mantiene separada de los requisitos de producto/API para que cada requisito de AWS tenga su propio documento.

## Estado (actualizado 2026-12-27)

| Fase | Estado | Evidencia |
| --- | --- | --- |
| Fase 0 — Acceso AWS CLI | **Completada** | Perfil local `levertools` en `~/.aws`; identidad verificada; AWS CLI v2.44.5 instalado. |
| Fase 1 - Auditoría AWS | **Completada** | [`10-audit-report.md`](10-audit-report.md). Cuenta vacía; SCP de región activa (`p-08a81tt2`): S3/CloudFormation permitidos en `us-east-2` y denegados en `us-east-1`/otras regiones. Permisos actuales de `levertools-agent`: `ReadOnlyAccess`, `AmazonS3FullAccess`, `CloudFrontFullAccess`, `AWSCertificateManagerFullAccess`, `AmazonEC2FullAccess`, `IAMFullAccess` (adjuntada 2026-12-27). |
| Fase 2 — Diseño | **Completada y aprobada para documentación (2026-12-23)** | Documentos 01–09, 11, 13 y 15; ADR 0006 y ADR 0007. Sin recursos AWS creados. |
| Fase 3 - Implementación | **Fase 3A completada**; **integración backend/frontend de publicación implementada (2026-12-23)**; **Fase 3B (EC2 backend + PostgreSQL) desplegada el 2026-12-27** | Base Terraform + publicador S3/CloudFront, migración `008`, UI de dominios/builder y tests. Backend/DB en EC2 `i-081c6c9bb1271be78` (`3.136.206.242`, `us-east-2`), `api` + `postgres` healthy, migraciones aplicadas. Ver [12 de requisitos](../requirements/12-ec2-single-instance-deployment.md), [17](17-phase-3a-implementation-report.md) y [18](18-publishing-integration-report.md). |
| Fase 4 - Validación | **Base y publicación de plataforma validadas con AWS real**; backend validado por loopback en EC2 (TLS pendiente de DNS `A api.levertools.com`); dominio personalizado real pendiente de un dominio de cliente | Evidencia y resultados en [17](17-phase-3a-implementation-report.md), [18](18-publishing-integration-report.md) y requisito 12 §15. |
| Fase 5 - Documentación final de recursos | **Parcial**: IDs/ARN documentados; faltan DNS/TLS, backups y validación end-to-end del backend | Ver informes 17 y 18 y requisito 12 §15. |

## Decisiones cerradas (2026-12-23)

- **Dominio principal/marca**: `levertools.com` (DNS en **Cloudflare**).
- **Frontend React**: `app.levertools.com` servido desde **Cloudflare Pages**.
- **Backend**: todo en AWS sobre **una única instancia EC2 en `us-east-2`** con Docker Compose (`api` + `postgres` + `caddy`), IP elástica, TLS Let's Encrypt y rol IAM de instancia; sin ALB/ECS/RDS/NAT/ECR en la primera etapa. API en `api.levertools.com` (DNS-only en Cloudflare).
- **Funnels de usuarios sin dominio**: `{slug}.levertools-sand.website`; `levertools-sand.website` está en **Namecheap**; wildcard CNAME al routing endpoint de CloudFront SaaS Manager y certificado wildcard compartido ACM `us-east-1` validado por DNS en Namecheap.
- **Dominios personalizados**: `www.cliente.com` es el hostname canónico de contenido; el apex `cliente.com` redirige 301 a `https://www.cliente.com` con un único Distribution Tenant que cubre ambos dominios y certificado gestionado de CloudFront (`ManagedCertificateRequest cloudfront`); si el DNS no admite ALIAS/ANAME/flattening se usa `redirectApex=false` + forwarding del registrador.
- **Regiones**: recursos regionales en `us-east-2` (buckets S3, estado Terraform, EC2/backend); servicios globales en `us-east-1` (CloudFront, ACM de CloudFront, Route 53, IAM/STS). `levertools-agent` tiene S3/CloudFront/ACM/EC2 full access, `ReadOnlyAccess` e `IAMFullAccess` (2026-12-27). El frontend queda fuera del despliegue en EC2 (se realiza manualmente por separado).
- **Modelo de tenants**: dinámico; el backend con AWS SDK crea/actualiza/elimina Distribution Tenants y solicita certificados gestionados; Terraform no declara tenants dinámicos en su estado.
- **Cuenta**: Paid account plan (evidencia en [`15-aws-account-plan-analysis.md`](15-aws-account-plan-analysis.md)); Advanced AWS features descartado por ahora.

## Índice

| Documento | Requisito / fase |
| --- | --- |
| [`01-aws-access-cli.md`](01-aws-access-cli.md) | Acceso a AWS CLI, perfil `levertools`, variables de `.env`, regiones, backend de estado y verificación. |
| [`02-architecture.md`](02-architecture.md) | Arquitectura objetivo, diagrama, inventario de recursos y flujos de petición/publicación. |
| [`03-cloudfront-saas-manager.md`](03-cloudfront-saas-manager.md) | Requisito A — Multi-Tenant Distribution, Connection Group, Distribution Tenants, parámetros de origen, certificados y límites. |
| [`04-s3-publishing.md`](04-s3-publishing.md) | Requisito B — buckets en `us-east-2`, estructura de claves, OAC, publicación, actualización, rollback y retención. |
| [`05-security-multitenant.md`](05-security-multitenant.md) | Requisito C — aislamiento entre tenants, Host header, cache poisoning/leakage, path traversal, archivos privados y TLS. |
| [`06-domains-ssl.md`](06-domains-ssl.md) | Requisito D — app/API, subdominios de plataforma en Namecheap, dominios personalizados con `www` canónico, certificados, estados y reintentos. |
| [`07-cache-performance.md`](07-cache-performance.md) | Requisito E — cache policies, redirección canónica, compresión, HTTP/2 y HTTP/3, invalidaciones y errores. |
| [`08-terraform-iac.md`](08-terraform-iac.md) | Requisito 5 — Terraform, módulos (incluida EC2 del backend), estado remoto y frontera con SDK/backend. |
| [`09-iam-and-credentials.md`](09-iam-and-credentials.md) | Requisito 6 — perfiles, roles, mínimo privilegio, secretos y rotación. |
| [`10-audit-report.md`](10-audit-report.md) | Fase 1 — informe de auditoría de la cuenta `024902988681` y verificación SCP 2026-12-23. |
| [`11-design-decisions.md`](11-design-decisions.md) | Fase 2 — decisiones, alternativas, plan de implementación y riesgos. |
| [`12-validation-and-runbooks.md`](12-validation-and-runbooks.md) | Fases 4 y 5 — matriz de pruebas, aprovisionamiento de dominios, recuperación y operación. |
| [`13-costs-and-quotas.md`](13-costs-and-quotas.md) | Estimación de costos (incluida la EC2 única del backend) y cuotas relevantes. |
| [`15-aws-account-plan-analysis.md`](15-aws-account-plan-analysis.md) | Análisis Free vs Paid vs Advanced, SCP regional y recomendación técnica. |
| [`16-iam-levertools-agent-policy.md`](16-iam-levertools-agent-policy.md) | Política IAM mínima (JSON validado) para que `levertools-agent` implemente la infraestructura. |
| [`17-phase-3a-implementation-report.md`](17-phase-3a-implementation-report.md) | Informe de implementación y validación de la Fase 3A (IDs, ARN, DNS y pruebas). |
| [`18-publishing-integration-report.md`](18-publishing-integration-report.md) | Informe de integración backend/frontend de publicación S3 + CloudFront y validación real. |
| [`../decisions/0006-aws-cloudfront-saas-manager.md`](../decisions/0006-aws-cloudfront-saas-manager.md) | ADR de publicación con CloudFront SaaS Manager y Terraform. |
| [`../decisions/0007-backend-single-ec2-docker.md`](../decisions/0007-backend-single-ec2-docker.md) | ADR de backend en EC2 única con Docker, frontend en Cloudflare y dominios de funnels. |
| [`../decisions/0008-static-publishing-backend-integration.md`](../decisions/0008-static-publishing-backend-integration.md) | ADR de publicación estática integrada y dominios personalizados. |

> El documento `14-*` no existe: la numeración salta de 13 a 15 porque el informe de plan de cuenta se acordó como `15-aws-account-plan-analysis.md`.

## Alcance inicial

- Una **Multi-Tenant Distribution** (`lt-prod-mtd`) y un **Connection Group** (`lt-prod-cg`).
- Un **Distribution Tenant por dominio conectado**; los crea el backend dinámicamente.
- Dos buckets S3 privados en **`us-east-2`**: funnels (HTML/CSS/JS) y assets (imágenes/recursos), ambos con OAC.
- Políticas de caché propias (`lt-html`, `lt-assets`), response headers policy (`lt-security-headers`) y CloudFront Function para normalización de rutas y redirección canónica `www`.
- Certificado wildcard compartido `*.levertools-sand.website` (ACM `us-east-1`) y certificados gestionados por CloudFront para dominios personalizados.
- Frontend React en Cloudflare Pages (`app.levertools.com`); backend en una **EC2 única** en `us-east-2` con Docker Compose (fase posterior).
- Infraestructura base en Terraform; tenants dinámicos e invalidaciones los gestiona el backend con AWS SDK.

## Fuera de alcance de esta etapa

- Modificar código del backend, esquema o migraciones de PostgreSQL.
- Crear recursos AWS antes de contar con permisos IAM acotados y aprobación explícita.
- WAF, Origin Shield, Anycast IP, logging v2, ALB/ECS/RDS/NAT/ECR y multi-región (opciones futuras con costo asociado).
- Configurar Cloudflare Pages o el DNS de Namecheap/Cloudflare desde AWS (se documentan los registros; la carga se hace en cada proveedor).

## Referencias oficiales consultadas

- [Understand how multi-tenant distributions work](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/distribution-config-options.html)
- [Distribution tenant customizations](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/tenant-customization.html)
- [Request certificates for your CloudFront distribution tenant](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/managed-cloudfront-certificates.html)
- [Restrict access to an Amazon S3 origin (OAC)](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)
- [Terraform `aws_cloudfront_multitenant_distribution`](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/cloudfront_multitenant_distribution)
- [Terraform `aws_cloudfront_connection_group`](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/cloudfront_connection_group)
- [Terraform `aws_cloudfront_distribution_tenant`](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/cloudfront_distribution_tenant)
- [Choosing an AWS Free Tier plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) y [Supported AWS services for Sign up for AWS (new)](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html)
- [AWS Regions for your projects](https://docs.aws.amazon.com/accounts/latest/reference/project-regions.html)
