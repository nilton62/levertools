# ADR 0007 - Backend en una sola EC2 con Docker, frontend en Cloudflare y dominios de funnels

- **Estado**: aceptado (2026-12-23); actualizado 2026-12-25 para reflejar 2 contenedores (`api` + `postgres`), Caddy en host y frontend en Cloudflare Workers Static Assets. Ver [`requirements/12-ec2-single-instance-deployment.md`](../requirements/12-ec2-single-instance-deployment.md).
- **Fecha**: 2026-12-23
- **Área**: infraestructura / despliegue / dominios
- **Relacionado**: `docs/infrastructure/02-architecture.md`, `06-domains-ssl.md`, `08-terraform-iac.md`, `09-iam-and-credentials.md`, `11-design-decisions.md`, `decisions/0006-aws-cloudfront-saas-manager.md`

## Contexto

El backend es Node.js/Express con PostgreSQL y ya se empaqueta en Docker. El objetivo es operar todo el backend en AWS sin multiplicar servicios administrados (sin ALB, ECS, RDS, NAT Gateway ni ECR en la primera etapa). El frontend React se sirve desde Cloudflare con el dominio principal `levertools.com` y la app en `app.levertools.com`. Los funnels publicados se sirven con S3 + CloudFront SaaS Manager; los usuarios sin dominio usan subdominios de `levertools-sand.website` (DNS en Namecheap) y los usuarios con dominio propio usan `www.cliente.com` como hostname canónico.

## Decisión

- **Backend**: una única instancia **EC2 en `us-east-2`** con Docker Compose ejecutando:
  - `api` (contenedor de la aplicación Node/Express),
  - `postgres` (PostgreSQL con volumen persistente en EBS; alternativa futura: RDS),
  - `caddy` (reverse proxy con TLS automático de Let's Encrypt para `api.levertools.com`).
  - IP elástica y security group con 80/443 públicos y SSH restringido a la IP del administrador.
  - Rol IAM de instancia (`levertools-backend-role`) para publicar en S3 (`us-east-2`) y gestionar Distribution Tenants/invalidaciones de CloudFront, sin claves estáticas.
  - Secretos en archivo de entorno del host con permisos restringidos o Docker secrets; nunca en la imagen ni en el repositorio.
  - Backups con snapshots EBS y `pg_dump` periódico (destino a definir: volumen separado o S3).
- **Frontend**: React/Vite desplegado en **Cloudflare Pages**, servido en `app.levertools.com`; el DNS de `levertools.com` está en Cloudflare. No se crea una distribución CloudFront estándar para la app.
- **API**: `api.levertools.com` con registro DNS en Cloudflare (DNS-only) apuntando a la IP elástica de la EC2; TLS con Caddy/Let's Encrypt. El backend usa `CORS_ORIGINS=https://app.levertools.com`, `PUBLIC_APP_URL=https://app.levertools.com` y proxies de confianza configurados (fase de despliegue).
- **Funnels de plataforma**: `*.levertools-sand.website` (dominio en Namecheap) apuntando al routing endpoint de CloudFront SaaS Manager; certificado wildcard compartido en ACM `us-east-1` validado por DNS en Namecheap; un Distribution Tenant dinámico por slug con su `siteId`.
- **Dominios personalizados**: `www.cliente.com` es el hostname canónico de contenido; el apex `cliente.com` redirige 301 a `https://www.cliente.com` mediante tenant de redirección + CloudFront Function cuando el DNS admite ALIAS/ANAME, o mediante forwarding del registrador como fallback. Certificados gestionados por CloudFront o ACM/self-hosted en migraciones.
- **Frontera Terraform/backend**: Terraform gestiona la base (buckets, OAC, políticas, función, multiplicación MTD/connection group, ACM compartido, seguridad de red e instancia EC2/rol); el backend con AWS SDK gestiona los Distribution Tenants dinámicos e invalidaciones. Ver [`docs/infrastructure/08-terraform-iac.md`](../infrastructure/08-terraform-iac.md).

## Alternativas

- **VPS + Docker**: descartado porque el objetivo es operar todo el backend en AWS.
- **ECS Fargate + ALB + RDS + ECR + NAT**: descartado en la primera etapa por costo y número de servicios administrados; queda como evolución si se necesita escalado horizontal, Multi-AZ gestionado o despliegue sin servidor.
- **CloudFront estándar para el frontend**: descartado porque el frontend se sirve desde Cloudflare.
- **Subdominios de funnels bajo `levertools.com`**: descartado; los funnels de usuarios sin dominio usan `levertools-sand.website` y `levertools.com` queda para la marca/app/API.

## Consecuencias

- Menor costo y menor cantidad de servicios AWS, a cambio de administrar una instancia (parches, backups, monitoreo) y de un único punto de falla hasta migrar a ECS/RDS Multi-AZ.
- El backend necesita una IP elástica y TLS propio en Caddy (no ACM en ALB).
- Los CNAME de SaaS Manager y la validación ACM en Cloudflare/Namecheap deben ser **DNS-only**, nunca proxied.
- Cambios de dominio o de hostname de la app requieren actualizar variables del backend/frontend y la configuración DNS.
- El modelo de tenants dinámicos y el aislamiento por `siteId`/`origin_path` no cambian.

## Disparadores de revisión

- Necesidad de alta disponibilidad real (migrar a ECS Fargate + RDS Multi-AZ + ALB).
- Crecimiento del backend o tareas de larga duración que no quepan en una instancia.
- Necesidad de SSO/IAM Identity Center, WAF o multi-región (evaluar Advanced AWS features).

## Actualización 2026-12-25 - 2 contenedores Docker y frontend en Workers

Se mantiene la decisión de una sola EC2 en `us-east-2` sin ALB/ECS/RDS, con estos ajustes operativos que prevalecen sobre el texto anterior cuando haya conflicto:

- **Contenedores Docker en la EC2: exactamente 2** — `api` (imagen `levertools-api:<tag>`) y `postgres` (`postgres:19.0-alpine` con volumen EBS). No se construye imagen `migrate` ni `dev` en producción.
- **Caddy deja de ser contenedor**: se instala en el host (systemd) y hace reverse proxy TLS Let's Encrypt de `api.levertools.com` a `127.0.0.1:3000`. Así se mantienen solo 2 imágenes Docker.
- **Frontend**: Cloudflare Workers Static Assets en `app.levertools.com` (en lugar de Cloudflare Pages); `VITE_API_URL=https://api.levertools.com`. No se ejecuta en la EC2.
- **Rutas**: `app.levertools.com` (Workers) + `api.levertools.com` (A DNS-only → Elastic IP EC2) comparten `levertools.com`, manteniendo cookies same-site. Una dirección por defecto de EC2 no ofrece HTTPS/cookie same-site adecuados para producción; solo sirve para pruebas internas.
- **Migraciones**: `docker compose run --rm api node dist/db/migrate-cli.js`; el target `migrate` del Dockerfile queda pendiente de corregir o de no usarse.
- **Fuente de verdad detallada**: [`requirements/12-ec2-single-instance-deployment.md`](../requirements/12-ec2-single-instance-deployment.md), con recursos Terraform, compose, variables, backups, hardening, release/rollback y checklist de aceptación.

## Actualización 2026-12-27 — API proxied en Cloudflare e IP real en Caddy

- **Rutas**: `api.levertools.com` pasa de DNS-only a **proxied en Cloudflare** (nube naranja) para añadir WAF/rate limiting de edge, mitigación DDoS y ocultar la IP del origen. `app.levertools.com` (frontend manual en Workers) sigue fuera de la EC2.
- **IP real del cliente**: con Cloudflare proxied y `TRUST_PROXY=1`, Express tomaba la IP del edge de Cloudflare (EE. UU.) como `req.ip` y Adcombo recibía esa IP. Se corrige en Caddy: bloque global `servers { trusted_proxies static <rangos oficiales Cloudflare>; client_ip_headers CF-Connecting-IP }` + `reverse_proxy 127.0.0.1:3000 { header_up X-Forwarded-For {client_ip} }` + `log`. Caddy solo acepta `CF-Connecting-IP` de peers de Cloudflare y reenvía a Express un `X-Forwarded-For` con la IP real; `TRUST_PROXY=1` (un solo salto de confianza, Caddy) se mantiene. Sin `header_up`, Caddy añadía la IP del edge al final del `X-Forwarded-For` y Express seguía tomando la IP de EE. UU.
- **Seguridad adicional**: Cloudflare SSL/TLS **Full (strict)**; pendiente restringir SG 80/443 a rangos de Cloudflare y/o Authenticated Origin Pulls y activar reglas WAF/rate limiting/Bot Fight Mode en el dashboard.
- **Verificado**: vía Cloudflare los logs de la API muestran `x-forwarded-for = 179.6.35.155` (un único valor, IP real); conexión directa con `CF-Connecting-IP: 1.2.3.4` y `X-Forwarded-For: 1.2.3.4` falseados → la API recibe `179.6.35.155` (IP TCP real).
