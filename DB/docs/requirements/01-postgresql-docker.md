# Requisitos: PostgreSQL local en Docker

## 1. Objetivo

Definir un stack reproducible para levantar PostgreSQL 19 en Docker durante el desarrollo de Levertools, alineado con el Backend y sin Redis.

El stack debe permitir:

- Iniciar PostgreSQL con un solo comando.
- Persistir los datos entre reinicios.
- Conectarse desde el Backend en host y desde el Backend en Docker.
- Ejecutar las migraciones y el seed existentes sin cambios de código.
- Retirar Redis del flujo local de base de datos.

## 2. Alcance

Incluido:

- Contenedor PostgreSQL.
- Volumen persistente.
- Puerto local.
- Credenciales locales.
- Healthcheck.
- Conexión con el Backend.
- Migraciones y seed.
- Operación básica: start, stop, logs, reset y verificación.

Fuera de alcance:

- Redis, rate limiting, colas o worker.
- Contenedores de API o frontend.
- pgAdmin.
- Producción, alta disponibilidad, replicación, backups/PITR y TLS.
- Cambios de código en el Backend.

## 3. Fuentes de verdad

Rutas del Backend: se escriben desde la raíz de `DB/` (`../Backend/...`), no desde este archivo. Los comandos `cd ../Backend` asumen que se ejecutan desde `DB/`.

| Fuente | Uso |
| --- | --- |
| `../Backend/.env` | `DB_DRIVER=postgres` y `DATABASE_URL` local actual |
| `../Backend/.env.docker` | Conexión desde la API/worker en Docker (`host.docker.internal`) |
| `../Backend/.env.docker.example` | Contrato de variables de entorno |
| `../Backend/src/config.ts` | Validación de `DATABASE_URL`, `DB_DRIVER` y `PGLITE_DATA_DIR` |
| `../Backend/src/db/schema.ts` | Esquema real y migración `001_schema` |
| `../Backend/src/db/migrate.ts` | Runner de migraciones |
| `../Backend/src/db/seed.ts` | Datos demo |
| `../Backend/docs/requirements/10-docker-runtime.md` | Reglas de Docker del Backend |
| `../Backend/docs/architecture/01-stack.md` | Versión objetivo de PostgreSQL |

El valor actual de la contraseña local está en `../Backend/.env`; no se copia en esta documentación ni se commitea.

## 4. Estado de implementación

### 4.1 Estado implementado

Verificado en el entorno local:

- `docker-compose.yml` en la raíz de `DB/` con un único servicio PostgreSQL.
- Contenedor `lever-postgres`.
- Imagen `postgres:19.0-alpine` (PostgreSQL 19.0).
- Base de datos `lever`; usuario `lever`.
- Puerto host `5433` → contenedor `5432`.
- Volumen nombrado `lever_pgdata`, montado en `/var/lib/postgresql`.
- `PGDATA` de la imagen: `/var/lib/postgresql/19/docker`.
- Healthcheck `pg_isready`; `restart: unless-stopped`; `shm_size: 256mb`.
- Datos restaurados desde el dump pre-compose; 18 tablas y `schema_migrations = 001_schema`.
- `lever-redis` retirado; la API corre DB-only con `redis: "not_configured"`.
- Dump de seguridad en `backups/lever-pre-compose-*.dump`; el volumen anónimo anterior se conserva.

### 4.2 Antecedentes (pre-implementación)

- Contenedor manual `lever-postgres` con `postgres:19-alpine`.
- Volumen anónimo en `/var/lib/postgresql`, sin healthcheck y con `restart: no`.
- `lever-redis` en `6380` con claves efímeras de rate limiting.
- La API/worker consumían Redis externo.

Los requisitos de este documento describen el reemplazo ya implementado.

## 5. Requisitos funcionales

### DB-DOCKER-001 — Imagen

Usar `postgres:19.0-alpine` para alinear con PostgreSQL 19.0 del Backend.

- No usar `latest`.
- Si se cambia de major, actualizar este documento y probar migraciones/restore.
- La variante Alpine es aceptable para desarrollo local; producción usa el PostgreSQL externo/gestionado definido por el Backend.

### DB-DOCKER-002 — Servicio único

El compose de base de datos contiene **solo** el servicio PostgreSQL.

- No incluir Redis.
- No incluir pgAdmin.
- No incluir API, worker ni frontend.
- No incluir un segundo PostgreSQL.

### DB-DOCKER-003 — Identidad y base

- Base: `lever`.
- Usuario: `lever`.
- Password: variable `POSTGRES_PASSWORD`, sin valor real en el repositorio.
- `POSTGRES_DB` y `POSTGRES_USER` pueden tener valores por defecto locales, pero deben ser configurables.
- El usuario `lever` es un superusuario del contenedor (y tiene `BYPASSRLS`) y **solo** se acepta para desarrollo local. No sirve para probar RLS. Producción requiere roles separados (`app_rw`, `migrator`, etc.) según las skills de seguridad.

### DB-DOCKER-004 — Puerto

- Publicar `5433` en el host por defecto: `5433:5432`.
- El puerto debe ser configurable con `POSTGRES_PORT`.
- No publicar PostgreSQL en internet.
- Si el Backend corre en host, el bind por defecto es `127.0.0.1` (más seguro).
- Si el Backend corre en Docker y usa `host.docker.internal`, se debe usar `POSTGRES_BIND=0.0.0.0` en local o una red Docker compartida. Documentar la elección; no exponer a redes no confiables.

### DB-DOCKER-005 — Persistencia

- Usar un volumen nombrado: `lever_pgdata`.
- Montarlo en `/var/lib/postgresql`, que es el volumen declarado por `postgres:19-alpine`; el `PGDATA` real queda en `/var/lib/postgresql/19/docker`.
- No montar en `/var/lib/postgresql/data` para esta imagen: no es la ruta efectiva y los datos se perderían al recrear el contenedor.
- `docker compose down` conserva el volumen.
- `docker compose down -v` lo destruye; debe documentarse como operación destructiva.

### DB-DOCKER-006 — Salud y reinicio

- Healthcheck con `pg_isready` sobre el usuario y la base configurados.
- `restart: unless-stopped`.
- `stop_grace_period` de al menos 30 s para un apagado ordenado.
- `shm_size` explícito (por ejemplo `256mb`) para evitar problemas de memoria compartida en desarrollo.

### DB-DOCKER-007 — Conexión con Backend

El Backend debe seguir usando el contrato existente:

```text
DB_DRIVER=postgres
DATABASE_URL=postgresql://lever:<password>@127.0.0.1:5433/lever
```

Desde un contenedor del Backend:

```text
DATABASE_URL=postgresql://lever:<password>@host.docker.internal:5433/lever
```

No cambiar rutas, nombre de base, usuario ni el esquema para este stack. Si se cambia el puerto, actualizar `DATABASE_URL` en `../Backend/.env` y `../Backend/.env.docker`.

### DB-DOCKER-008 — Migraciones y seed

Las migraciones y el seed se ejecutan desde `../Backend`, no desde el contenedor de base de datos:

```bash
cd ../Backend
npm run db:migrate
npm run db:seed
```

- `db:migrate` ejecuta `src/db/migrate-cli.ts` y aplica `001_schema` una sola vez.
- `db:migrate` también ejecuta el seed cuando `SEED_DEMO=true` (por defecto en desarrollo).
- `db:seed` ejecuta migraciones y luego el seed.
- No meter SQL manual en el contenedor como sustituto de una migración.
- Si se cambia el esquema, seguir `postgresql-migrations-schema-evolution`; editar `schemaSql` no altera una base ya marcada con `001_schema`.

### DB-DOCKER-009 — Verificación

Comandos mínimos:

```bash
docker compose ps
docker exec lever-postgres pg_isready -U lever -d lever
docker exec lever-postgres psql -U lever -d lever -c "select * from schema_migrations;"
docker exec lever-postgres psql -U lever -d lever -c "\dt"
```

Resultado esperado:

- Contenedor `healthy`.
- `pg_isready` responde `accepting connections`.
- `schema_migrations` contiene `001_schema`.
- Las tablas del Backend existen (18 tablas en total, incluyendo `schema_migrations`).
- El Backend responde `database: "ok"` en `/api/ready`.

## 6. Compose implementado

El compose está en la raíz de `DB/` (`docker-compose.yml`). Este es su contenido de referencia; el contenedor manual anterior fue retirado después del dump y el restore.

```yaml
name: lever-db

services:
  postgres:
    image: postgres:19.0-alpine
    container_name: lever-postgres
    restart: unless-stopped
    stop_grace_period: 30s
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-lever}
      POSTGRES_USER: ${POSTGRES_USER:-lever}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?POSTGRES_PASSWORD is required}
      TZ: ${TZ:-Europe/Madrid}
    ports:
      - "${POSTGRES_BIND:-127.0.0.1}:${POSTGRES_PORT:-5433}:5432"
    volumes:
      - lever_pgdata:/var/lib/postgresql
    shm_size: 256mb
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 10s

volumes:
  lever_pgdata:
    name: lever_pgdata
```

El `.env` local del compose está en la raíz de `DB/` y está en `.gitignore`. Variables:

```text
POSTGRES_DB=lever
POSTGRES_USER=lever
POSTGRES_PASSWORD=<mismo password que ../Backend/.env>
POSTGRES_PORT=5433
# 0.0.0.0 permite que el Backend en Docker use host.docker.internal.
# Si el Backend corre en host, usar 127.0.0.1.
POSTGRES_BIND=0.0.0.0
TZ=Europe/Madrid
```

No commitear el `.env` de `DB/` si contiene un password real. Para el valor local actual, leer `../Backend/.env`; no duplicarlo en documentación.

## 7. Operación

```bash
# Levantar
docker compose up -d postgres

# Estado y logs
docker compose ps
docker compose logs -f postgres

# Detener conservando datos
docker compose stop postgres

# Bajar conservando el volumen
docker compose down

# Destructivo: borra el volumen y todos los datos
# docker compose down -v
```

### Reset de desarrollo

Solo si se acepta perder los datos:

```bash
docker compose down -v
docker compose up -d postgres
cd ../Backend
npm run db:migrate
npm run db:seed
```

Antes de cualquier reset, hacer dump si los datos importan.

## 8. Migración desde el contenedor manual anterior

Este procedimiento se ejecutó al adoptar el compose y se conserva como runbook para futuras migraciones. El contenedor anterior usaba un volumen anónimo. **No usar `docker rm -v` ni `docker volume prune`** hasta hacer un dump.

Procedimiento seguro:

```bash
# 1. Dump lógico dentro del contenedor
docker exec lever-postgres pg_dump -U lever -d lever -Fc -f /tmp/lever.dump

# 2. Copiar el dump al host
docker cp lever-postgres:/tmp/lever.dump .\lever.dump

# 3. Detener y retirar el contenedor viejo SIN borrar su volumen
docker stop lever-postgres
docker rm lever-postgres

# 4. Levantar el compose nuevo (volumen nombrado vacío)
docker compose up -d postgres

# 5. Restaurar el dump
docker cp .\lever.dump lever-postgres:/tmp/lever.dump
docker exec lever-postgres pg_restore -U lever -d lever --clean --if-exists /tmp/lever.dump
```

Si no se necesitan los datos actuales, se puede omitir el dump y ejecutar migraciones/seed sobre el volumen nuevo.

## 9. Troubleshooting

- **Puerto ocupado:** el contenedor manual o el compose usan `5433`. Verificar con `docker ps` y `Get-NetTCPConnection -LocalPort 5433` (Windows) antes de levantar.
- **Backend no conecta desde Docker:** `host.docker.internal:5433` requiere que el puerto esté publicado. Si el bind es `127.0.0.1`, usar el Backend en host o cambiar `POSTGRES_BIND=0.0.0.0` en local.
- **Contenedor unhealthy:** revisar `docker compose logs postgres`; verificar que el password no tenga caracteres problemáticos en la URL y que el volumen no esté corrupto.
- **Datos desaparecen al recrear:** se montó `/var/lib/postgresql/data` en lugar de `/var/lib/postgresql`, o se usó `down -v`.
- **`schema_migrations` vacío:** no se ejecutó `npm run db:migrate` desde `../Backend`.
- **Migración no aplica cambios nuevos:** `001_schema` ya está marcada; crear un nuevo paso/ID en `migrate.ts`, no editar una migración aplicada.

## 10. Criterios de aceptación

Verificado en el entorno local el **2026-12-12**:

- [x] `docker compose config` es válido con el `.env` local.
- [x] `docker compose up -d postgres` deja el contenedor `healthy`.
- [x] `pg_isready -U lever -d lever` responde correctamente.
- [x] El volumen `lever_pgdata` persiste tras `docker compose down` y `up`.
- [x] `docker compose down -v` está documentado como destructivo.
- [x] El compose no contiene `redis`.
- [x] `../Backend` conecta con `DATABASE_URL` y `DB_DRIVER=postgres`.
- [x] `npm run db:migrate` y `npm run db:seed` funcionan contra el contenedor.
- [x] `schema_migrations` contiene `001_schema`.
- [x] `/api/ready` reporta `database: "ok"` y `redis: "not_configured"`.
- [x] El bind `0.0.0.0:5433` está justificado para el Backend en Docker local; no se configuró port forwarding.
- [x] El password local no está en git; se lee de `.env` y `.env` está en `.gitignore`.

## 11. No objetivos

- Redis.
- Producción o alta disponibilidad.
- Backups automáticos y PITR (ver `postgresql-backup-disaster-recovery` cuando aplique).
- RLS y roles de producción; el usuario `lever` es local.
- pgAdmin.
- Orquestación Kubernetes/ECS.

## 12. Ver también

- [`../architecture/01-data-model.md`](../architecture/01-data-model.md) — esquema real de tablas, relaciones, índices y JSONB.
- [`02-retirar-redis.md`](02-retirar-redis.md) — retiro de Redis del stack de base de datos.
