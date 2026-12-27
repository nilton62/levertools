# Arquitectura del sistema

## Estilo

**Monolito modular** desplegable como API + worker. Un solo repositorio, una base PostgreSQL y un Redis. No microservicios en el MVP: los límites se enforced con módulos, imports y tests de arquitectura.

```text
┌──────────────┐      HTTPS      ┌──────────────────────────┐
│ Frontend SPA │ ──────────────> │ CDN / Reverse Proxy      │
└──────────────┘                 │ TLS, WAF, rate limit edge│
                                 └────────────┬─────────────┘
                                              │
                         ┌────────────────────┴────────────────────┐
                         │             API (Express 5)             │
                         │ auth │ funnels │ domains │ integrations │
                         │ ai   │ settings│ public  │ dashboard    │
                         └───────┬───────────────┬─────────────────┘
                                 │               │
                    ┌────────────┴───┐   ┌───────┴────────┐
                    │ PostgreSQL 19  │   │ Redis 8        │
                    │ datos + sesión │   │ rate/cache/queue│
                    └────────────────┘   └───────┬────────┘
                                                 │
                                        ┌────────┴────────┐
                                        │ Worker (BullMQ) │
                                        │ publish, email, │
                                        │ webhooks, DNS   │
                                        └────────┬────────┘
                                                 │
                                        ┌────────┴────────┐
                                        │ S3 / CDN        │
                                        │ assets, HTML    │
                                        └─────────────────┘
```

## Módulos

```text
src/
  modules/
    auth/            # login, registro, sesión, reset, MFA
    users/           # perfil, memberships
    workspaces/      # workspace, settings, plan
    funnels/         # CRUD, pasos, bloques, duplicado
    publishing/      # preflight, snapshots, páginas públicas
    domains/         # DNS, verificación, TLS, principal
    integrations/    # catálogo, OAuth, credenciales, webhooks
    ai/              # proveedor, prompts, validación, cuotas
    leads/           # captura pública, eventos
    dashboard/       # agregados y actividad
    audit/           # eventos append-only
  platform/
    config/          # env Zod
    db/              # Kysely, pool, migrator
    cache/           # Redis
    queue/           # BullMQ
    http/            # middleware, errores, request ID
    security/        # CSRF, CORS, helmet, rate limit
    logging/         # Pino
    storage/         # S3
    mail/            # Nodemailer
  jobs/              # workers
  app.ts             # composición HTTP
  server.ts          # lifecycle
```

Reglas:

- Un módulo solo importa la API pública (`index.ts`) de otro.
- Dominio/aplicación no importan Express, Kysely, Redis ni SDKs.
- El composition root cablea adaptadores.
- Prohibidos ciclos; CI con dependency-cruiser/ESLint.
- `platform` no contiene reglas de negocio.

## Capas por módulo

```text
http/          rutas, schemas Zod, mappers
application/   casos de uso, puertos, transacciones
domain/        entidades, invariantes, errores
infrastructure/adapters (Postgres, Redis, S3, proveedores)
index.ts       API pública
```

## Flujo de una petición

1. Proxy/CDN termina TLS, aplica límites de borde.
2. Express: request ID, Pino, Helmet, CORS, body limits.
3. Rate limit global/por ruta.
4. Sesión: leer cookie, hash, buscar en DB, verificar expiración/revocación.
5. CSRF en mutaciones cookie-auth.
6. Validar body/params/query con Zod.
7. Autorización: cargar recurso con workspace, evaluar policy.
8. Caso de uso + transacción.
9. Mapper a DTO; set headers; log de completion.
10. Error handler: problem+json seguro, requestId.

## Sesión y tenant

- `sessions` en PostgreSQL es la fuente de verdad; Redis opcional para cache con invalidación.
- `workspaceId` sale de la sesión + membership.
- RLS como defensa: `set_config('app.workspace_id', $1, true)` por transacción.
- Jobs incluyen `workspaceId`, `actorId`, `requestId`; el worker revalida.

## Colas y jobs

BullMQ 6.7.14 sobre Redis:

| Job | Disparador | Reintentos |
| --- | --- | --- |
| `publish-funnel` | POST publish | 3 con backoff |
| `render-publication` | publish | 3 |
| `send-email` | reset, verificación, notificación | 5 |
| `verify-domain` | POST verify (si se hace async) | 3 |
| `deliver-webhook` | evento de integración | 8 con jitter |
| `sync-lead` | lead creado | 5 |
| `weekly-digest` | cron | 3 |
| `purge-deleted` | cron diario | 1 |

- Jobs idempotentes por `jobId`/clave de negocio.
- Cola con límite de tamaño; backpressure; dead-letter visible.
- No publicar antes del commit: usar outbox o encolar después con verificación.
- Worker separado del API; escalar independientemente.

## Publicación

1. Validar schema y preflight.
2. Crear revisión inmutable (`funnel_publications`).
3. Renderizar con renderer compartido (extraído de Front o paquete interno) en worker.
4. Subir artefacto a S3/CDN con hash.
5. Actualizar funnel a `published` y puntero a revisión.
6. Invalidar caché de la URL.

Servir `GET /p/:slug` desde CDN si existe artefacto; fallback a render dinámico cacheado. Nunca renderizar el draft.

## Dominios y TLS

- Verificación DNS en worker o request con timeout.
- Certificados gestionados por plataforma/ACME; renovación monitorizada.
- Enrutamiento por `Host` en el proxy; la API no confía en `X-Forwarded-Host` sin proxy trust.
- Dominio inactivo/desconocido: 404 sin enumeración.
- Páginas públicas no comparten cookies de sesión de la app.
- Integración Adcombo: configuración/API key cifrada en servidor; formularios de landing con acción Adcombo envían a `/api/public/adcombo/orders`, que valida funnel publicado, completa la oferta y llama a `api.adcombo.com/api/v2/order/create/`; los pedidos se registran en `adcombo_orders` y la API key nunca llega al navegador.
- Creación de funnel completo con IA (`POST /api/ai/funnel`): genera 2–3 pasos freeform según integración (Adcombo landing/prelanding + Meta Pixel), aplica patches de navegación/formulario, guarda artefactos/pasos y publica páginas por `?step=N` con Meta Pixel y redirección al paso siguiente tras pedido.
- Referencias por URL: `modules/ai/reference.ts` descarga HTML de hasta 5 URLs con protección SSRF/DNS pinning, extrae Open Graph/JSON-LD/texto/imágenes con `parse5` y pasa el contenido como datos no confiables al prompt de cada paso; el wizard puede previsualizar la extracción con `/api/ai/reference/preview`.

## IA

- `AiProvider` como puerto; adaptador DeepSeek v?a SDK `openai` 7.74.0 (JSON mode, thinking disabled).
- Skills versionadas en `content/skills/` se sincronizan a PostgreSQL y se resuelven por generaci?n; el prompt se compone en servidor. El cat?logo incluye skills propias y adaptaciones condensadas con atribuci?n de Taste Skill, Impeccable y Emil Kowalski, agrupadas en el preset `craft-premium`.
- DeepSeek usa planificaci?n (direcci?n/copy/estructura) y luego materializaci?n a bloques v?lidos.
- Modo freeform: DeepSeek genera HTML/CSS/JS anotado con iconos SVG inline originales, `parse5` extrae bloques/campos editables (`text`, `image`, `link`, `video`, `form`), anclas y una paleta de colores detectada, y sanea el SVG inline; el builder edita en iframe sandbox (paleta global, imagen, video, enlace/botón, acción de formulario, estilo) y añade toolbars por bloque para insertar/mejorar con IA, duplicar, mover y eliminar; cada operación estructural crea una nueva versión de artefacto y se publica con CSP sandbox + parches validados y runtime confiable de scroll.
- Llamada síncrona con timeout para la UI; si se necesita más, job + polling (no en MVP).
- Validación Zod de salida, moderación, cuotas y auditoría.
- Circuit breaker y fallback a error seguro; nunca devolver JSON inválido al builder.

## Almacenamiento

- PostgreSQL: fuente de verdad.
- Redis: rate limit, caché, colas; no fuente de verdad.
- S3: uploads y artefactos publicados; bucket privado + CDN.
- Backups: PITR de PostgreSQL; versionado de S3 si está disponible.

## Despliegue

- Contenedor multi-stage, non-root, `NODE_ENV=production`; ver `../requirements/10-docker-runtime.md`.
- **Desarrollo local**: API en Docker y PostgreSQL en el stack externo `../DB`; el compose de `Backend/` no incluye base de datos. Redis/worker son opcionales/futuros.
- **Producción (2026-12-25)**: una única EC2 en `us-east-2` con exactamente 2 contenedores Docker (`api` + `postgres`), Caddy instalado en el host para TLS (`api.levertools.com`) y frontend en Cloudflare Workers Static Assets (`app.levertools.com`). Ver [`../requirements/12-ec2-single-instance-deployment.md`](../requirements/12-ec2-single-instance-deployment.md).
- Migraciones como job separado con `node dist/db/migrate-cli.js` usando la imagen `api`, no en el arranque de la API.
- Readiness falla si DB/Redis no están disponibles.
- Graceful shutdown con SIGTERM.
- Secretos inyectados por archivos de entorno `chmod 600` en el host (o gestor de secretos); nunca en imagen/Git.
- Un origen para SPA+API o CORS con credenciales; en producción `app.levertools.com` (Workers) consume `api.levertools.com` (EC2) con CORS exacto y cookies same-site.

## Observabilidad

- Request ID/trace ID en logs, errores y auditoría.
- Métricas por ruta, status, duración, pool, colas y rate limit.
- Alertas: 5xx, p95, colas, fallos de publicación, backups, errores de IA.
- Dashboards separados de auditoría.

## Decisiones pendientes de infraestructura

- Proveedor de hosting (AWS/GCP/Azure/Render/Fly) y región exacta.
- Gestor de secretos.
- CDN y emisión TLS para dominios custom.
- Proveedor de email (SMTP/SES/Postmark).
- Proveedor de IA y modelo por defecto.
- Política de retención y DPA.

Estas decisiones no bloquean el scaffold; se registran antes de producción.
