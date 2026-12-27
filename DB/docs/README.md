# Documentación de la base de datos Levertools

Esta carpeta define los requisitos para levantar y operar la base de datos PostgreSQL de Levertools en Docker durante desarrollo. Es independiente del compose del Backend: aquí solo vive PostgreSQL.

## Convención de rutas

Salvo indicación contraria, las rutas del Backend se escriben desde la raíz de `DB/` (`../Backend/...`), no desde el archivo actual. Los comandos `cd ../Backend` asumen que se ejecutan desde `DB/`.

## Estado implementado

- `docker-compose.yml` en la raíz de `DB/` levanta un único servicio PostgreSQL.
- Contenedor: `lever-postgres` con `postgres:19.0-alpine` (PostgreSQL 19.0) en `5433`.
- Volumen nombrado: `lever_pgdata`, montado en `/var/lib/postgresql`; el `PGDATA` real es `/var/lib/postgresql/19/docker`.
- Healthcheck con `pg_isready`, `restart: unless-stopped` y `shm_size: 256mb`.
- Datos restaurados desde el dump pre-compose; el esquema tiene 18 tablas y `schema_migrations` contiene `001_schema`.
- Redis no forma parte del stack; `lever-redis` fue retirado.
- La API corre en modo DB-only: `/api/ready` responde `database: "ok"` y `redis: "not_configured"`. El worker fue retirado.
- `.env` local y `backups/` están protegidos por `.gitignore`.
- Dump de seguridad: `backups/lever-pre-compose-*.dump`; el volumen anónimo anterior se conserva como respaldo.
- El bind es `0.0.0.0:5433` en local para que el Backend en Docker use `host.docker.internal`; no se debe exponer a internet.

## Documentos

1. [`requirements/01-postgresql-docker.md`](requirements/01-postgresql-docker.md) — requisitos, compose implementado, conexión con Backend, persistencia, migraciones y operación.
2. [`requirements/02-retirar-redis.md`](requirements/02-retirar-redis.md) — alcance y procedimiento ejecutado para eliminar Redis del stack local sin tocar PostgreSQL.
3. [`architecture/01-data-model.md`](architecture/01-data-model.md) — esquema real implementado, tablas, relaciones, índices, JSONB y diferencias con el modelo objetivo.

## Inicio rápido

El compose y el `.env` ya están implementados en la raíz de `DB/`. Desde esa raíz:

```bash
docker compose up -d postgres
docker compose ps
docker compose logs -f postgres
```

Migraciones y seed desde `../Backend`:

```bash
cd ../Backend
npm run db:migrate
npm run db:seed
```

Verificación:

```bash
docker exec lever-postgres pg_isready -U lever -d lever
docker exec lever-postgres psql -U lever -d lever -c "select count(*) from schema_migrations;"
```

`docker compose down` conserva el volumen. `docker compose down -v` es destructivo y borra `lever_pgdata`.

## Regla principal

El stack de base de datos solo incluye PostgreSQL. No agregar Redis, pgAdmin, la API ni el worker a este compose. Redis, si vuelve a ser necesario, debe vivir en un compose separado y con su propio ciclo de vida.

## Fuentes de verdad

- Backend: `../Backend/.env`, `../Backend/.env.docker.example`, `../Backend/src/config.ts`.
- Esquema y migraciones: `../Backend/src/db/schema.ts`, `migrate.ts`, `seed.ts`.
- Docker del Backend: `../Backend/docs/requirements/10-docker-runtime.md`.
- Skills de PostgreSQL: `.opencode/skills/` y catálogo `.opencode/postgresql-skills-catalog.md`.
