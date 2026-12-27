# Fase 2 — Decisiones de diseño y plan de implementación

- **Estado**: aceptado para documentación (2026-12-23). La **Fase 3 (crear recursos)** sigue pendiente de permisos IAM acotados y de aprobación explícita de cada `apply`.
- **Auditoría**: [`10-audit-report.md`](10-audit-report.md) · **Análisis de plan/SCP**: [`15-aws-account-plan-analysis.md`](15-aws-account-plan-analysis.md)
- **ADRs**: [`0006`](../decisions/0006-aws-cloudfront-saas-manager.md) (publicación CloudFront SaaS Manager + Terraform) y [`0007`](../decisions/0007-backend-single-ec2-docker.md) (backend EC2 única, frontend Cloudflare, dominios).

## 0. Restricciones de cuenta confirmadas (2026-12-23)

- Cuenta `024902988681`, Paid account plan (según evidencia); Advanced AWS features **no** activado.
- SCP de restricción regional: acciones regionales permitidas en **`us-east-2`** (región seleccionada del proyecto); en `us-east-1` solo servicios globales/particionales; otras regiones denegadas. No se requiere editar la SCP si respetamos la separación regional/global.
- `levertools-agent` solo tiene `ReadOnlyAccess`; debe recibir una política acotada para Fase 3.
- La cuenta está vacía de recursos de esta arquitectura (0 buckets, 0 tenants/connection groups, 0 certificados, 0 hosted zones).
- DNS: `levertools.com` en **Cloudflare** (frontend en `app.levertools.com` vía Cloudflare Pages); `levertools-sand.website` en **Namecheap** (subdominios de funnels).

## 1. Decisiones de arquitectura

### D0 — Separación de regiones y dominios

- **Regional (`us-east-2`)**: buckets S3 (funnels, assets), bucket/lock de estado Terraform, EC2 del backend con EBS/EIP.
- **Global (`us-east-1` cuando el servicio lo exige)**: CloudFront (MTD, connection group, cache/OAC/función), ACM de CloudFront (`*.levertools-sand.website` y certificados de tenants personalizados), IAM/STS. Route 53 no se usa inicialmente (DNS en Cloudflare/Namecheap).
- **Dominios**: `levertools.com` = marca/app/API (`app.levertools.com` en Cloudflare Pages; `api.levertools.com` → EC2 DNS-only). `levertools-sand.website` = base de funnels para usuarios sin dominio (`{slug}.levertools-sand.website`). `levertools.com` **no** se usa para funnels de usuarios.

### D1 — CloudFront SaaS Manager en lugar de una distribución estándar por tenant

- **Decisión**: una Multi-Tenant Distribution (`lt-prod-mtd`) + un Connection Group (`lt-prod-cg`) + un Distribution Tenant por dominio, con parámetro `siteId`.
- **Motivo**: centraliza la plantilla (orígenes, cache policies, cabeceras, función) y permite tenants por dominio con parámetros, certificados e invalidaciones propias; escalar dominios sin crear distribuciones estándar.
- **Alternativas rechazadas**: distribución estándar por dominio (límite/costo operativo); pooled wildcard tenant (comparte prefijo S3 y caché, menor aislamiento).

### D2 — Modelo de tenants dinámico (backend con AWS SDK)

- **Decisión**: el backend crea/actualiza/elimina Distribution Tenants, solicita certificados gestionados de tenant y ejecuta invalidaciones por tenant mediante `@aws-sdk/client-cloudfront`. Terraform solo administra la base (MTD, connection group, OAC, políticas, función, ACM compartido, buckets, IAM/EC2).
- **Motivo**: los tenants nacen en tiempo de ejecución al conectar dominios; no pueden depender de un `terraform apply` por cliente, y Terraform no debe compartir estado con recursos que el backend modifica.
- **Alternativa rechazada**: administrar tenants con Terraform (conflicto de ownership, alta de dominios desde la app imposible sin pipeline).

### D3 — Dos buckets S3 privados en `us-east-2`

- **Decisión**: `levertools-prod-funnels-024902988681` (HTML/CSS/JS) y `levertools-prod-assets-024902988681` (imágenes/recursos), ambos en `us-east-2`, privados con OAC.
- **Motivo**: separar ciclos de vida, cache policies y tipos de contenido; aislar uploads de usuario del HTML publicado.
- **Alternativa considerada**: un solo bucket con prefijos; más simple pero mezcla TTLs y tipos de contenido. Queda como optimización futura.

### D4 — OAC sin acceso público ni OAI

- **Decisión**: OAC con firma SigV4 y política de bucket limitada a `cloudfront.amazonaws.com` + `AWS:SourceArn` de la MTD; Block Public Access total; sin `ListBucket` para CloudFront.
- **Motivo**: OAI es legacy; el acceso público directo expondría la estructura. OAC es la práctica recomendada y compatible con multi-tenant.
- **Verificación**: en Fase 4 se prueba que el acceso directo a S3 devuelve 403 y que solo CloudFront sirve el contenido; se valida la condición `AWS:SourceArn` exacta con una prueba real.

### D5 — Publicación: assets con hash primero, HTML al final, invalidación por tenant

- **Decisión**: assets content-addressed e inmutables antes que el HTML; HTML con `Cache-Control: public, max-age=60` e invalidación dirigida al publicar (`CreateInvalidationForDistributionTenant`); manifiesto de revisión en PostgreSQL para rollback y limpieza.
- **Motivo**: evita HTML apuntando a assets inexistentes y permite rollback sin reconstruir; la invalidación por tenant no afecta a otros clientes.
- **Alternativas rechazadas**: actualizar `origin_path` por publicación (latencia/costo); invalidar `/*` rutinariamente (destruye caché de assets y cuesta); versionar HTML en la URL (la URL pública debe permanecer estable).

### D6 — Certificados y dominios

- **Plataforma**: wildcard compartido ACM `*.levertools-sand.website` en `us-east-1`, validado por DNS en Namecheap; heredado por los tenants de plataforma.
- **Dominios personalizados**: `www.cliente.com` es el hostname canónico de contenido; se crea tenant de contenido con certificado gestionado por CloudFront (`ValidationTokenHost=cloudfront` para dominios nuevos sin tráfico) o `self-hosted`/ACM propio en migraciones. El apex `cliente.com` redirige 301 a `https://www.cliente.com`: tenant de redirección + función `lt-path-rewrite` cuando el DNS admite ALIAS/ANAME/flattening, o forwarding en el registrador como fallback.
- **Motivo**: automatiza emisión/renovación para dominios nuevos y permite migraciones sin downtime; `www` canónico es el modelo de producto acordado (estilo Systeme.io).
- **Consecuencia**: como no hay hosted zone en Route 53 de esta cuenta, la validación ACM y los CNAME de tenants se cargan en Namecheap/Cloudflare/proveedor del cliente, siempre **DNS-only** (no proxied).

### D7 — Backend en una única EC2 con Docker; frontend en Cloudflare

- **Decisión**: backend en una **EC2 en `us-east-2`** con Docker Compose (`api` + `postgres` + `caddy`), IP elástica, EBS, security group, TLS Let's Encrypt e **instance profile** `levertools-backend-role`; API en `api.levertools.com` (registro DNS-only en Cloudflare). Frontend React/Vite en **Cloudflare Pages** en `app.levertools.com`.
- **Motivo**: todo el backend en AWS sin multiplicar servicios administrados (sin ALB/ECS/RDS/NAT/ECR), usando IAM role sin claves estáticas; el frontend ya está en Cloudflare y `levertools.com` está allí.
- **Alternativas**: ECS Fargate + RDS Multi-AZ + ALB (mejor HA, mayor costo/complejidad, futura); VPS (descartado: objetivo todo en AWS).
- **Detalle**: [`../decisions/0007-backend-single-ec2-docker.md`](../decisions/0007-backend-single-ec2-docker.md).

### D8 — Caché y rendimiento

- **Decisión**: `lt-html` (Min 0 / Default 60 / Max 300 s) para HTML; `lt-assets` (Min 0 / Default 1 día / Max 1 año) para assets; sin query strings, cookies ni headers en la clave; Gzip + Brotli; función de normalización y redirección; `redirect-to-https`; errores sin cachear; `TLSv1.2_2021`; HTTP/2 y HTTP/3 si está soportado.
- **Motivo**: actualizaciones de HTML rápidas con invalidación dirigida, assets inmutables con caché máxima, cero superficie de cache poisoning.

### D9 — Alcance inicial sin WAF, Origin Shield, Anycast ni logging v2

- **Motivo**: evitar costo fijo y complejidad antes de tráfico real; además AWS WAF con CloudFront no está disponible en el nuevo AWS experience sin Advanced features. Se reevalúa con métricas de abuso/costo/latencia.
- **Costos**: alarma de presupuesto (AWS Budgets) y spend limit en AWS Settings (Paid).

### D10 — Nombres, entornos y propiedad

- Prefijo `lt-prod-`, buckets `levertools-prod-*-024902988681`, estado `levertools-tfstate-024902988681-us-east-2`; un solo entorno `production` inicialmente; todo parametrizado.

## 2. Inventario de recursos (Fase 3 y fase backend posterior)

| # | Recurso | Tipo Terraform | Región | Notas |
| --- | --- | --- | --- | --- |
| 1 | Bucket de estado Terraform + bloqueo | `aws_s3_bucket` + políticas/versionado/SSE/BPA; lockfile S3 o DynamoDB | `us-east-2` | Bootstrap, `force_destroy=false`. |
| 2 | Bucket funnels | `aws_s3_bucket` + BPA/ownership/versioning/SSE/policy/lifecycle | `us-east-2` | `force_destroy=false`. |
| 3 | Bucket assets | Ídem | `us-east-2` | Ídem. |
| 4 | Origin Access Control | `aws_cloudfront_origin_access_control` | global | `s3`/`always`/`sigv4`. |
| 5 | Cache policy HTML | `aws_cloudfront_cache_policy` | global | `lt-html`. |
| 6 | Cache policy assets | `aws_cloudfront_cache_policy` | global | `lt-assets`. |
| 7 | Response headers policy | `aws_cloudfront_response_headers_policy` | global | `lt-security-headers`. |
| 8 | CloudFront Function | `aws_cloudfront_function` | global | `lt-path-rewrite` (rutas + apex→www), publicada en `LIVE`. |
| 9 | Multi-Tenant Distribution | `aws_cloudfront_multitenant_distribution` | global | `lt-prod-mtd`, dos orígenes, behaviors, parámetro `siteId`. |
| 10 | Connection Group | `aws_cloudfront_connection_group` | global | `lt-prod-cg`, IPv6. |
| 11 | Certificado wildcard compartido | `aws_acm_certificate` | `us-east-1` | `*.levertools-sand.website`; validación DNS en Namecheap. |
| 12 | IAM backend | `aws_iam_role` + policy + `aws_iam_instance_profile` | global | `levertools-backend-role` (trust `ec2.amazonaws.com`). |
| 13 | EC2 backend (fase posterior) | `aws_instance`, `aws_ebs_volume`, `aws_eip`, `aws_security_group` | `us-east-2` | Docker Compose `api`+`postgres`+`caddy`; sin ALB/ECS/RDS/NAT/ECR. |
| 14 | DNS y frontend | Manual en Cloudflare/Namecheap | — | `app.` Pages; `api.` A DNS-only; wildcard + validación ACM en Namecheap. |
| 15 | Route 53 | No se usa | — | No hay hosted zones en la cuenta. |

No se incluyen en Terraform los Distribution Tenants de clientes (los crea el backend); para la validación se crea un tenant de prueba por CLI/SDK con aprobación y se elimina al finalizar.

## 3. Plan de implementación (Fase 3)

### Prerrequisitos bloqueantes

1. Aprobación de este diseño y de los ADR 0006/0007 (documentación aprobada 2026-12-23).
2. **Permisos IAM acotados**: adjuntar a `levertools-agent` (o configurar un rol de ejecución en `~/.aws`) la política de plan/apply descrita en [`09-iam-and-credentials.md`](09-iam-and-credentials.md). No es necesario modificar la SCP si se respeta `us-east-2` regional / `us-east-1` global, ni activar Advanced features.
3. Confirmar en AWS Settings que el plan es Paid y configurar spend limit/Budgets.
4. Acceso a los paneles DNS: Cloudflare (`levertools.com`, registro `api` y `app` Pages) y Namecheap (`levertools-sand.website`, wildcard CNAME + validación ACM).
5. Instalar Terraform y fijar versión del provider (verificar esquema antes de codificar).

### Orden de ejecución

1. **Terraform**: instalar, verificar `terraform providers schema -json` con AWS provider ≥ 6.28.
2. **Bootstrap** del backend remoto en `us-east-2`; migrar estado local al backend S3.
3. **Módulo S3**: buckets, OAC y políticas; validar BPA y acceso directo 403.
4. **Módulo CloudFront**: cache policies, response headers policy, función, MTD y connection group. Revisar `terraform plan` y aplicar con aprobación.
5. **Certificado wildcard `*.levertools-sand.website`** (`us-east-1`): solicitar; cargar registros de validación en Namecheap; esperar emisión; asociar a la MTD.
6. **DNS de plataforma** en Namecheap: wildcard CNAME `*` → routing endpoint (DNS-only) y validación ACM.
7. **Módulo IAM**: `levertools-backend-role` + instance profile; validar con `simulate-principal-policy`.
8. **Tenant(s) de prueba + objetos de prueba** (S3/CloudFront): crear tenant(s) con el backend/SDK/CLI aprobado, subir HTML/CSS/JS/imagen y ejecutar la matriz de [`12-validation-and-runbooks.md`](12-validation-and-runbooks.md).
9. **Fase backend AWS** (posterior, con su propia aprobación): módulo `ec2-backend` (EC2 + EBS + EIP + SG), Docker Compose (Caddy + api + postgres), secretos, despliegue del backend y DNS `api.levertools.com` en Cloudflare (DNS-only). Conectar el frontend en Cloudflare Pages (`app.levertools.com`) con `VITE_API_URL=https://api.levertools.com`.
10. **Limpieza de prueba** o conservación documentada; actualizar documentación final con IDs/ARNs/routing endpoint (Fase 5).

### Aprobaciones requeridas

- Antes de cada `terraform apply` que cree/modifique recursos.
- Antes de cualquier operación destructiva (delete/destroy, limpieza de buckets, eliminación de tenants, cambios DNS).
- Antes de tocar la zona DNS de `levertools.com` (Cloudflare) o `levertools-sand.website` (Namecheap) o migrar dominios con tráfico.

## 4. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| IAM insuficiente/amplio | Bloqueo o exceso de privilegio | Política acotada por acción/recurso; simulación y revisión antes de aplicar; sin AdministratorAccess. |
| SCP regional | S3/EC2 fallan si se intentan en `us-east-1` | Usar `us-east-2` para regionales y `us-east-1` solo globales; documentado en providers Terraform y runbooks. |
| Error de condición OAC (`AWS:SourceArn`) | 403 en todas las rutas o acceso demasiado amplio | Probar con un tenant real; ajustar ARN de la MTD/tenant según AWS; nunca abrir a público. |
| Escape de prefijo por path traversal | Acceso cruzado | Función de normalización + pruebas con `curl --path-as-is` y variantes codificadas; sin ListBucket. |
| Redirección apex/`www` mal configurada | Bucles o certificados no emitidos | Regla de función limitada a hosts personalizados sin `www`; excepción `/.well-known/*`; pruebas de 301 y certificado; fallback forwarding. |
| DNS en Namecheap/Cloudflare con proxy | SaaS Manager no rutea o ACM no valida | CNAME de tenants y validación ACM siempre DNS-only; documentar en runbook. |
| Certificado wildcard no validado | Sin HTTPS en subdominios de plataforma | Cargar el CNAME de validación en Namecheap; monitorear emisión; no asociar hasta `ISSUED`. |
| HTML cacheado obsoleto | Usuarios ven versión anterior | TTL corto + invalidación por tenant al publicar; monitoreo de invalidaciones. |
| Single point of failure EC2 | Caída del backend | Backups EBS/`pg_dump`, health checks, reinicio Docker; plan de migración a ECS/RDS Multi-AZ (ADR 0007). |
| Costos por invalidaciones/recursos | Factura inesperada | Invalidaciones dirigidas, sin WAF/Origin Shield/ALB/RDS iniciales, Budgets/spend limit. |
| Provider SaaS Manager cambia | Plan/apply falla | Versión fijada, schema verificado y plan revisado; cambios con aprobación. |

### D11 - Publicación estática integrada en backend y frontend

- **Decisión**: implementar el publicador S3/CloudFront en backend con AWS SDK v3, `siteId` por funnel/dominio, certificado gestionado CloudFront por tenant y UI de builder/dominios adaptada. Detalle completo en [ADR 0008](../decisions/0008-static-publishing-backend-integration.md) y evidencia en [18-publishing-integration-report.md](18-publishing-integration-report.md).
- **Motivo**: la base AWS ya estaba validada; la integración local/Docker debe reproducir el comportamiento desplegado sin depender de Terraform para tenants dinámicos.
