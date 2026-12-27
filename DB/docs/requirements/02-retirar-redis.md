# Requisitos: retirar Redis del stack local de base de datos

## 1. Objetivo

Eliminar Redis del stack local de base de datos y de la documentación de levantamiento, porque el trabajo actual de PostgreSQL no lo necesita. El nuevo compose de base de datos debe contener únicamente PostgreSQL.

## 2. Decisión

- Redis **no** forma parte del stack de base de datos.
- No se agrega `redis` al compose de PostgreSQL.
- El contenedor local `lever-redis` se retira del entorno de desarrollo actual.
- El soporte de Redis dentro del código del Backend no se elimina en este cambio; se documenta como fuera del alcance para no romper rate limiting, readiness ni el worker sin una refactorización aprobada.

## 3. Estado de implementación

Rutas del Backend: se escriben desde la raíz de `DB/` (`../Backend/...`), no desde este archivo.

### 3.1 Estado implementado

- `lever-redis` fue retirado; no hay contenedor Redis en el entorno local.
- El puerto `6380` quedó libre.
- `REDIS_URL` está comentado en `../Backend/.env` y `../Backend/.env.docker`.
- La API fue recreada en modo DB-only; `/api/ready` responde `database: "ok"` y `redis: "not_configured"`.
- El rate limiting de desarrollo usa memoria por proceso.
- El worker fue detenido y retirado del entorno local.
- Los datos de PostgreSQL se conservaron; el cambio de contenedor/volumen pertenece al documento 01.

### 3.2 Antecedentes (pre-implementación)

- Contenedor `lever-redis` con `redis:8-alpine`.
- Puerto host `6380` → contenedor `6379`.
- Sin volumen persistente.
- Tenía claves efímeras de rate limiting con TTL (prefijo `rl:`).
- `../Backend/.env` y `../Backend/.env.docker` definían `REDIS_URL`.
- El Backend usaba Redis de forma opcional en desarrollo para rate limiting y readiness; el worker lo requería para arrancar.
- `../Backend/src/config.ts` exige `REDIS_URL` en producción.
- `../Backend/src/jobs/worker.ts` no arranca sin `REDIS_URL`.
- `../Backend/src/security/rate-limit.ts` usa memoria cuando Redis no está configurado en desarrollo.

Por tanto: Redis no es fuente de verdad de la base de datos, pero sí tiene uso técnico en el Backend. Retirarlo del stack de base de datos no equivale a borrar su soporte del código.

El procedimiento de la sección 5 se ejecutó y se conserva como runbook.

## 4. Alcance

Incluido:

- Retirar `lever-redis` del entorno local.
- Excluir Redis del compose y de los requisitos de PostgreSQL.
- Evitar que el flujo de base de datos dependa de Redis.
- Documentar el impacto en API, worker y rate limiting.
- Dejar una ruta clara para volver a habilitarlo en un compose separado si se necesita.

Fuera de alcance:

- Borrar `ioredis`, `rate-limit-redis` o el worker del Backend.
- Eliminar `REDIS_URL` de la configuración de producción.
- Cambiar la arquitectura de rate limiting o colas.
- Tocar el contenedor `lever-postgres` o su volumen.
- Implementar jobs o colas.

## 5. Requisitos

### REDIS-001 — Compose de base de datos sin Redis

El compose de `DB/` no debe contener:

- servicio `redis`;
- imagen `redis:*`;
- puerto `6379` o `6380`;
- volumen de Redis;
- red exclusiva de Redis.

### REDIS-002 — Documentación sin Redis

Los documentos de levantamiento de PostgreSQL no deben pedir Redis como requisito.

- `docs/README.md` no lo incluye en el inicio rápido.
- `docs/requirements/01-postgresql-docker.md` no lo incluye en el compose.
- Si se menciona, debe ser para aclarar que está fuera de alcance.

### REDIS-003 — Flujo DB-only

Para trabajar solo con la base de datos:

- No iniciar el perfil `worker` del Backend.
- No depender de `REDIS_URL` para migraciones, seed, consultas o tests de esquema.
- Ejecutar `npm run db:migrate` y `npm run db:seed` con PostgreSQL únicamente.
- Si el Backend corre en modo DB-only, quitar o comentar `REDIS_URL` en el `.env` local y reiniciar la API para evitar intentos de conexión y errores en logs.

### REDIS-004 — Retiro seguro del contenedor

Procedimiento ejecutado; se conserva como runbook. Antes de retirar:

```bash
docker inspect lever-redis
docker logs --tail 50 lever-redis
```

Si no hay jobs pendientes ni datos que conservar:

```bash
docker stop lever-redis
docker rm lever-redis
```

Redis no tiene volumen persistente en este entorno; las claves actuales son efímeras. No ejecutar `docker volume prune` ni `docker system prune --volumes` como parte de este procedimiento: podría afectar volúmenes de PostgreSQL.

### REDIS-005 — Verificación

```bash
docker ps -a --format "table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}"
docker ps -a --filter name=lever-redis
```

Resultado esperado:

- `lever-redis` no aparece.
- `lever-postgres` sigue arriba y saludable.
- El puerto `6380` queda libre.
- El compose de base de datos no referencia Redis.

### REDIS-006 — Backend sin Redis en local

Si se retira Redis y se reinicia la API sin `REDIS_URL`:

- La API debe arrancar en desarrollo con rate limiting en memoria.
- `/api/ready` debe reportar `redis: "not_configured"` o equivalente, sin fallar por Redis.
- El worker no debe iniciarse; su ausencia es esperada en DB-only.
- No afirmar que producción funciona sin Redis: `../Backend/src/config.ts` todavía lo exige en producción.

### REDIS-007 — Retorno futuro

Si Redis vuelve a ser necesario:

- Crear un compose separado, por ejemplo `docker-compose.redis.yml`.
- No mezclarlo con el compose de PostgreSQL.
- Documentar su versión, persistencia, puerto, seguridad y propósito.
- Volver a definir `REDIS_URL` en el entorno correspondiente.
- No reutilizar el nombre `lever-redis` para un stack distinto sin actualizar esta decisión.

## 6. Impacto esperado

| Área | Sin Redis |
| --- | --- |
| PostgreSQL / migraciones / seed | Sin impacto |
| Consultas y esquema | Sin impacto |
| Rate limiting en desarrollo | Memoria por proceso; suficiente para desarrollo |
| Rate limiting en producción | No soportado sin Redis; requiere decisión aparte |
| `/api/ready` | No debe fallar por Redis si no está configurado |
| Worker / colas | No arranca; fuera de alcance DB-only |
| Persistencia de datos | Sin impacto; Redis no era fuente de verdad |

## 7. Criterios de aceptación

Verificado en el entorno local el **2026-12-12**:

- [x] `lever-redis` fue retirado.
- [x] `docker ps` no muestra Redis en el stack de base de datos.
- [x] El compose de PostgreSQL no contiene Redis.
- [x] `docs/README.md` y el documento 01 no requieren Redis.
- [x] `npm run db:migrate` y `npm run db:seed` funcionan sin Redis.
- [x] La API en desarrollo arranca sin `REDIS_URL` en modo DB-only.
- [x] El worker no se inicia en modo DB-only.
- [x] Los datos de PostgreSQL se conservaron; el cambio de contenedor/volumen pertenece al documento 01.
- [x] Producción sigue documentada como dependiente de Redis hasta que se apruebe un cambio de código.

## 8. Limitaciones y riesgos

- El Backend todavía contiene dependencias y código de Redis; este documento no los elimina.
- El worker no puede funcionar sin Redis.
- El rate limiting en producción sigue requiriendo Redis.
- Si se reintroduce Redis, hacerlo en un compose separado, restaurar `REDIS_URL` y volver a levantar el worker.
- Si en el futuro se elimina Redis del Backend, actualizar `../Backend/src/config.ts`, `../Backend/src/app.ts`, `../Backend/src/modules/health/routes.ts`, `../Backend/src/security/rate-limit.ts`, `../Backend/src/jobs/worker.ts`, dependencias y documentación en un cambio separado.
