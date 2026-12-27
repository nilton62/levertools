# Docker y runtime del backend

## Alcance

Docker se usa **solo para el backend**: API. La base de datos PostgreSQL corre en la instancia `../DB` y **no se incluye** en este repositorio ni en `docker-compose.yml` local. Redis es opcional/futuro y no forma parte del stack DB-only actual.

> **Despliegue de producción (2026-12-25)**: el requisito [`12-ec2-single-instance-deployment.md`](12-ec2-single-instance-deployment.md) define el compose de producción en una sola EC2 con **2 contenedores Docker** (`api` + `postgres`), Caddy en el host y frontend en Cloudflare Workers. El compose local de `Backend/` sigue siendo solo API + PostgreSQL externo; no se modifica para desarrollo.

Artefactos preparados en la raíz de `Backend/`:

```text
Dockerfile
.dockerignore
docker-compose.yml
.env.docker.example
```

El `Dockerfile` es ejecutable y construye la imagen real del backend (multi-stage, usuario `node`, `tini`, rootfs read-only). Incluye las dependencias AWS SDK para la publicación estática.
## Imagen

- Base: `node:26.15.0-bookworm-slim` (Debian slim, glibc; evita problemas de binarios nativos como `argon2`).
- Multi-stage:
  1. `deps`: `npm ci` reproducible.
  2. `build`: compila TypeScript y elimina devDependencies.
  3. `runtime`: solo `dist`, `node_modules` de producción y `package.json`.
  4. `dev`: conserva devDependencies y ejecuta `npm run dev` para desarrollo local.
- Usuario no root `node`.
- `tini` como PID 1 para señales y reaping.
- `NODE_ENV=production`.
- `PORT=3000` por defecto.
- Sin secretos en la imagen, `ARG` ni capas. Todo por variables de entorno/gestor.
- `.dockerignore` excluye `node_modules`, `dist`, tests, docs, `.env*` y `.opencode`.

### Salida esperada del scaffold

El build debe producir:

```text
dist/server.js        # API
```

Si el scaffold usa otra ruta, actualizar `CMD`.

## Docker Compose

`docker-compose.yml` define solo servicios del backend:

- `api`: puerto `3000`, healthcheck, restart, read-only rootfs, `tmpfs /tmp`, `cap_drop: ALL`, `no-new-privileges`.
- `dev`: perfil opcional `dev`, target `dev` del Dockerfile, bind mount del código y `npm run dev` con hot reload.

No define `postgres`, `redis`, `pgadmin` ni vol?menes de base de datos. La conexi?n se configura con `DATABASE_URL` apuntando a `../DB`; `REDIS_URL` es opcional.

```bash
cp .env.docker.example .env.docker
# editar .env.docker con secretos reales locales; nunca commitearlo

# Desarrollo con hot reload (solo backend; DB externa):
docker compose --profile dev up --build dev

# Producción local: solo API:
docker compose up --build api

```

`env_file` es opcional (`required: false`) para que `docker compose config` funcione sin `.env.docker`; en ejecución real debe existir.

### Base de datos externa

- Producción: `DATABASE_URL` con TLS y credenciales del gestor de secretos.
- Desarrollo con PostgreSQL en el host: usar `host.docker.internal` (Docker Desktop) o la IP/red accesible; en Linux puede requerir `extra_hosts: ["host.docker.internal:host-gateway"]`.
- No usar `localhost` dentro del contenedor para referirse a la base del host.
- No montar el socket/volumen de PostgreSQL.
- Migraciones se ejecutan como job separado, no al arrancar cada réplica:

```bash
docker build --target migrate -t lever-tools-backend:migrate .
docker run --rm --env-file .env.docker lever-tools-backend:migrate
```

El Dockerfile incluye un stage `migrate`. Debe incluir el runner y las migraciones; si el scaffold las guarda fuera de `src`/`dist`, copiar `migrations/` en ese stage.

## Variables de entorno

Validar con Zod al arranque. Mínimas para el contenedor:

```text
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://...
# REDIS_URL es opcional/futuro
SESSION_SECRET=...
CSRF_SECRET=...
ENCRYPTION_KEY_B64=...
ADCOMBO_API_BASE_URL=https://api.adcombo.com
PUBLIC_APP_URL=https://app.levertools.com
PLATFORM_DOMAIN=app.levertools.com
CORS_ORIGINS=https://app.levertools.com
TRUST_PROXY=1
LOG_LEVEL=info
```

Para IA, email, S3 y dominios, ver `architecture/01-stack.md` y `.env.docker.example`. Nunca usar valores reales en el ejemplo.

### Email transaccional con Resend (implementado 2026-12-24)

La verificación de correo y recuperación por códigos OTP (ver [`11-auth-email-codes.md`](11-auth-email-codes.md)) usa el contenedor de producción con:

```text
MAIL_TRANSPORT=resend
RESEND_API_KEY=re_...
MAIL_FROM=Levertools <no-reply@dominio-verificado>
# MAIL_REPLY_TO=opcional@dominio-verificado
```

Reglas operativas:

- `MAIL_TRANSPORT=resend` en producción; `RESEND_API_KEY` va en el gestor de secretos/entorno del host, nunca en la imagen, `docker-compose.yml`, repositorio ni logs. En local se añadió a `.env`/`.env.docker` (gitignored).
- Si en producción falta `RESEND_API_KEY` o `MAIL_FROM`, el arranque falla claramente (validación Zod de configuración), no degrada silenciosamente el registro/recuperación.
- `MAIL_TRANSPORT=smtp` (con `SMTP_URL`) o `disabled` se reservan para desarrollo/tests; `disabled` solo es válido fuera de producción. Con `disabled`, los endpoints de código responden error controlado (`email_not_configured`) en lugar de crear cuentas sin posibilidad de verificación.
- El dominio de `MAIL_FROM` (`levertools.com`) está verificado en Resend con envío habilitado; mantener SPF/DKIM (y idealmente DMARC).
- El contenedor no necesita puertos nuevos ni servicios adicionales; Resend se consume por HTTPS saliente.
- Los correos contienen códigos OTP de un solo uso: no escribir el código en logs del contenedor ni en `docker compose config` visible.

## Seguridad del contenedor

- Non-root (`USER node`), `cap_drop: ALL`, `no-new-privileges`, rootfs read-only.
- `/tmp` como tmpfs; no persistir uploads en el contenedor (usar S3).
- Sin puertos de base de datos expuestos.
- Sin secretos en `Dockerfile`, compose, labels o logs.
- Healthcheck de liveness contra `/api/health`; readiness (`/api/ready`) para el orquestador, no para el healthcheck de Docker si la DB externa puede tardar.
- Límites de CPU/memoria en producción; `NODE_OPTIONS=--max-old-space-size` según recursos.
- TLS termina en proxy/CDN; el contenedor escucha HTTP interno.
- `trust proxy` configurado con el número de saltos reales.

## Operación

- Logs a stdout/stderr en JSON (Pino); el driver de Docker/plataforma los recolecta. No escribir archivos de log.
- Graceful shutdown ante SIGTERM (tini + handler en app), con timeout menor al del orquestador.
- Readiness debe fallar antes de drenar.
- Un proceso API por contenedor; escalar réplicas horizontalmente.
- Worker separado; ajustar concurrencia por cola y recursos.
- No ejecutar migraciones en el entrypoint de la API.
- No usar `docker compose` como orquestador de producción; usar el runtime de la plataforma (ECS/Kubernetes/Cloud Run/etc.) con los mismos parámetros.

## CI/CD

Pipeline mínimo:

```text
npm ci → lint → typecheck → unit → integration → build
→ docker build
→ docker scout/trivy/grype (high/critical)
→ SBOM
→ push registry
→ deploy staging
```

- Escanear la imagen, no solo dependencias.
- Firmar imágenes (cosign) si el registry lo soporta.
- Etiquetar por commit SHA y versión; no usar `latest` en producción.
- Validar `docker compose config` en CI.
- No construir con secretos como build args.
- Migraciones como paso previo al rollout, con backup y aprobación.

## Pruebas de aceptación

- [ ] `docker compose config` es válido sin secretos reales.
- [ ] Imagen construye en CI desde un lockfile limpio.
- [x] Contenedor corre como usuario `node`, no root.
- [x] Healthcheck responde y el contenedor se marca healthy con la app arrancada.
- [ ] SIGTERM drena y cierra en el timeout.
- [ ] `docker history`/capas no contienen secretos.
- [ ] `DATABASE_URL` externa funciona; no hay contenedor de PostgreSQL.
- [ ] Migración se ejecuta como job separado, no en el arranque.
- [ ] Imagen escaneada sin high/critical sin aceptar.

## No objetivos

- Contenerizar PostgreSQL, Redis, pgAdmin o backups. El stack DB-only no incluye Redis.
- Servir el frontend desde esta imagen (se decidirá en el despliegue/CDN).
- Orquestación completa multi-región.
- Secretos embebidos o imágenes `latest` en producción.

## Variables de publicación (implementadas)

Añadidas al esquema Zod de `src/config.ts`, a `.env.docker.example` y al compose local:

```text
PUBLISH_DRIVER=aws|mock
PUBLIC_API_URL=https://api.levertools.com
AWS_REGION=us-east-2
S3_FUNNELS_BUCKET=levertools-prod-funnels-024902988681
S3_ASSETS_BUCKET=levertools-prod-assets-024902988681
CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID=E3AO2WMK0WXL06
CLOUDFRONT_CONNECTION_GROUP_ID=cg_3NsSVqh3s1ADOTZNtfp7Zgp8nmI
CLOUDFRONT_ROUTING_ENDPOINT=d2jaddnmqjwjus.cloudfront.net
CLOUDFRONT_PLATFORM_DOMAIN=levertools-sand.website
```

- En producción `NODE_ENV=production` exige `PUBLISH_DRIVER=aws` y los buckets/IDs de CloudFront; en EC2 se usa el instance profile (sin claves estáticas en el contenedor).
- En desarrollo local/Docker se aceptan `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` o el fallback de `.env` (`ACCES_KEY`/`KEY_SECRET`). `.env.docker` no se versiona.
- La verificación real de dominios requiere `DOMAIN_VERIFICATION_MODE=dns`; los tests usan `PUBLISH_DRIVER=mock` y `DOMAIN_VERIFICATION_MODE=mock`.
- Validación local: `docker compose up -d --build api` deja el contenedor healthy en `http://localhost:3000`; `npm run db:migrate` aplica `008_publishing_sites` (también se ejecuta al arrancar la app en desarrollo).
