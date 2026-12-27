# Levertools — Backend

API del SaaS Levertools. Implementa el contrato que consume la SPA de `../Front`, con sesiones opacas, multitenancy, funnels, publicación, dominios, integraciones, settings e IA.

## Estado actual

- Backend MVP funcionando en Docker: **http://localhost:3000**
- PostgreSQL 19 corre como instancia externa en `../DB` (contenedor `lever-postgres`, puerto 5433). Redis no forma parte del stack DB-only actual; el backend lo soporta opcionalmente si se vuelve a habilitar.
- Autenticación real con Argon2id, cookies `HttpOnly`, CSRF, sesiones revocables y rate limiting.
- 18 skills de ingeniería backend en `.opencode/skills/`.
- Requisitos y contrato: `docs/README.md`.

## Base de datos

PostgreSQL 19 vive en `../DB` (contenedor `lever-postgres`, puerto `5433`):

```bash
cd ../DB
docker compose up -d postgres
docker compose ps
```

El backend se conecta con `DATABASE_URL` de `.env` (host) o `host.docker.internal:5433` (contenedor). Ejecutar migraciones/seed desde `Backend/`:

```bash
npm run db:migrate
npm run db:seed
npm run db:sync-skills
```

## Demo

```text
Email:    ana@levertools.test
Password: lever12345678
```

## Comandos

```bash
npm ci
npm run dev                 # desarrollo con tsx
npm run build
npm start                   # producción (dist/)
npm run typecheck
npm run lint
npm test                    # build + Vitest
npm run db:migrate
npm run db:seed
npm run db:sync-skills
```

## Docker

El compose solo levanta el backend (API). PostgreSQL corre en `../DB`; Redis no forma parte del stack actual.

```bash
cp .env.docker.example .env.docker
# editar DATABASE_URL/REDIS_URL y secretos; NODE_ENV=development para HTTP local

docker compose up -d --build api
docker compose logs -f api
docker compose down
```

Para desarrollo con hot reload:

```bash
docker compose --profile dev up --build dev
```

La imagen se construye multi-stage, corre como usuario `node`, con `tini`, `cap_drop: ALL`, rootfs read-only y healthcheck contra `/api/health`.

## API

Base: `/api`. El login/registro devuelve `user`, `workspace` y `csrfToken`; la sesión va en cookie. Las mutaciones autenticadas requieren `X-CSRF-Token`.

Endpoints principales:

- `POST /api/auth/login`, `/register`, `/logout`, `GET /api/auth/me`
- `GET|POST /api/funnels`, `GET|PATCH|DELETE /api/funnels/:id`
- `POST /api/funnels/:id/duplicate`, `/publish` (publica en S3/CloudFront y devuelve `publicUrl`)
- `GET|POST /api/domains`, `POST /api/domains/:id/verify`, `PATCH /api/domains/:id/primary`
- `GET /api/integrations`, `POST /api/integrations/:id/connect|disconnect`
- `GET /api/settings`, `PATCH /api/settings/profile|workspace|notifications`
- `GET /api/dashboard`
- `GET /api/ai/skills`; `POST /api/ai/landing`, `/api/ai/landing/deepseek`, `/api/ai/landing/freeform`, `/api/ai/block`
- `POST /api/public/leads`, `/api/public/events`
- `GET /p/:slug`
- `GET /api/health`, `/api/ready`
- `GET /api/openapi.json`, `/api/docs` (no producción)

## Datos

- Producción: PostgreSQL externo vía `DATABASE_URL`.
- Desarrollo sin PostgreSQL: PGlite en `.data/pglite` (solo dev/test).
- Redis opcional. Sin Redis, el rate limiting usa memoria (v?lido para una sola instancia).
- Migraciones idempotentes en `src/db/schema.ts`.

## Documentación

- Requisitos: `docs/README.md`
- Stack: `docs/architecture/01-stack.md`
- Contrato API: `docs/requirements/02-api-contract.md`
- Modelo de datos: `docs/architecture/03-data-model.md`
- Docker: `docs/requirements/10-docker-runtime.md`
- Roadmap: `docs/roadmap.md`

## Limitaciones actuales

- OAuth real de integraciones está en modo mock (`INTEGRATION_MODE=mock`).
- Verificación DNS real de dominios disponible con `DOMAIN_VERIFICATION_MODE=dns`; los tests usan `mock`.
- La publicación estática S3/CloudFront está integrada (`PUBLISH_DRIVER=aws`); en local/test puede usarse `PUBLISH_DRIVER=mock`. En local los formularios de landings HTTPS de CloudFront no pueden llamar a `http://localhost:3000` (mixed content); en producción usar `PUBLIC_API_URL=https://api.levertools.com`.
- El flujo real de dominio personalizado (certificado gestionado CloudFront + apex 301) queda pendiente de validar con un dominio de cliente accesible; está cubierto con proveedor mock en tests.
- El despliegue del backend en EC2 y del frontend en Cloudflare Pages (`app.levertools.com`/`api.levertools.com`) sigue pendiente de permisos IAM/EC2 y accesos DNS.
- La SPA debe enviar CSRF y usar `GET /auth/me` para producción.
