# Roadmap de implementación

Estado 2026-12-23: el backend MVP, la publicación estática S3/CloudFront y los dominios personalizados están implementados y validados en local con AWS real para subdominios de plataforma; queda pendiente el despliegue en EC2 y la validación con un dominio de cliente real.

## Fase 0 — Documentación (actual)

- [x] Requisitos, contrato API, modelo de datos, seguridad, stack y amenazas.
- [x] Catálogo de skills del proyecto.
- [ ] Validar supuestos con producto (roles, límites, billing, dominios).

**Salida:** documentación revisada y decisiones pendientes identificadas.

## Fase 1 — Fundación

- Scaffold Node 26 + TypeScript 6 + Express 5.
- Config Zod, logger Pino, error handler, request ID, health/readiness.
- PostgreSQL + Kysely + migraciones; Redis; S3; email.
- CI: install, lint, typecheck, unit, build.
- Docker multi-stage (API), compose sin contenedor de base de datos, graceful shutdown.
- OpenAPI base.

**Salida:** API arranca, `/api/health` y `/api/ready`, CI verde, migración inicial.

## Fase 2 — Auth y tenancy

- `users`, `workspaces`, `memberships`, `sessions`.
- Registro/login/logout/me, Argon2id, cookies, CSRF, rate limit.
- Recuperación de contraseña y verificación de email con OTP + Resend (backend/BD y frontend implementados en `requirements/11-auth-email-codes.md`).
- Roles y policy central; RLS.
- Auditoría de auth.
- Tests de sesión, CSRF y dos tenants.

**Salida:** frontend puede autenticarse con cookie; no hay acceso cruzado.

## Fase 3 — Funnels y builder

- CRUD de funnels, slugs, estados.
- `funnel_steps` con `PageSchema` JSONB validado.
- Crear blank/template/ai, duplicar, eliminar.
- PATCH completo del builder, normalización y validación.
- Dashboard básico con funnels.
- Tests de schema, autosave, duplicado.

**Salida:** crear/editar/recuperar funnels desde la SPA; datos persisten.

## Fase 4 — Publicación y páginas públicas

- Preflight, `funnel_publications`, snapshot.
- Renderer compartido/artefacto, S3/CDN.
- `GET /p/:slug`, cache y cabeceras.
- Leads y eventos; captura desde página publicada.
- Despublicar/archivar.

**Salida:** funnel publicado accesible por URL estable y lead guardado.

## Fase 5 — Dominios

- Alta/normalización, `dnsRecords`, verificación TXT/CNAME.
- Estado y reintentos, principal único.
- TLS/enrutamiento por Host.
- Despublicar al borrar dominio.
- Tests con resolver fake.

**Salida:** dominio real activo sirve una landing publicada.

## Fase 6 — IA

- Adaptador `AiProvider` + DeepSeek (SDK OpenAI-compatible) con fallback mock.
- `/ai/landing` y `/ai/block`, Zod, límites.
- Cuotas, rate limit, timeout, moderación.
- Persistencia/auditoría de generaciones.
- Tests con provider fake.

**Salida:** propuesta válida aplicable al builder sin claves en frontend.

## Fase 7 — Integraciones y webhooks

- Catálogo y estados.
- OAuth start/callback, state/PKCE, tokens cifrados.
- Webhook custom, firmas y reintentos.
- Webhooks entrantes con dedupe.
- Sincronización de leads a Mailchimp/webhook.
- Tests de replay/SSRF/idempotencia.

**Salida:** conectar/desconectar sin exponer tokens; eventos entregados una vez.

## Fase 8 — Settings y dashboard completo

- Perfil, workspace, notificaciones.
- Sesiones y cambio de contraseña.
- Dashboard con agregados reales y actividad.
- Billing placeholder; `revenueCents = 0`.
- Permisos member read-only.

**Salida:** settings funcional y dashboard sin datos mock.

## Fase 9 - Endurecimiento y lanzamiento

- Despliegue de producción en una sola EC2 `us-east-2`: backend + PostgreSQL en 2 contenedores Docker (`api` + `postgres`), Caddy en host y frontend en Cloudflare Workers (`requirements/12-ec2-single-instance-deployment.md`; pendiente de permisos IAM/Cloudflare).
- SAST/DAST/secret/dependency scans.
- Pentest interno, pruebas de carga y caos de dependencias.
- Backups/PITR y restauración probada.
- Alertas, runbooks, on-call.
- Revisión ASVS/API Top 10.
- Documentación final y handover.

**Salida:** checklist de producción completo, sin hallazgos críticos abiertos.

## Ruta crítica

```text
Fundación → Auth/tenancy → Funnels/builder → Publicación → Dominios
                                  ↘ IA (puede ir en paralelo tras funnels)
                                  ↘ Integraciones (tras publicación/leads)
                                  ↘ Settings/dashboard (tras auth/funnels)
```

## Dependencias externas

- Proveedor de hosting/región y gestor de secretos.
- PostgreSQL 19 gestionado (o 18 si el proveedor no soporta 19).
- Redis gestionado.
- S3 compatible + CDN.
- Resend como proveedor de email transaccional para OTP de auth (SMTP queda como fallback de desarrollo).
- Proveedor IA y presupuesto.
- Proveedores OAuth (Facebook Meta, Adcombo).
- Dominio de plataforma y capacidad de emitir TLS para dominios custom.

## Riesgos del plan

| Riesgo | Mitigación |
| --- | --- |
| Cambios de contrato del frontend | Congelar `client.ts`/`types.ts`; tests de contrato |
| Publicación con paridad visual | Renderer compartido/paquete; screenshots |
| DNS/TLS complejo | Empezar con subdominios/CNAME; apex después |
| IA impredecible | JSON schema, provider fake, cuotas, fallback |
| Coste de IA/email | Cuotas, presupuesto, alertas |
| Migraciones destructivas | Expand/contract, backups, revisión |
| Plazos | Priorizar MVP: auth + funnels + publicación + leads |

## Definición de lanzamiento

- Todos los criterios de `requirements/09-testing-acceptance.md`.
- Cero vulnerabilidades críticas/altas abiertas.
- Backups y restauración verificados.
- Rate limits y alertas activos.
- Runbooks y responsables definidos.
- Frontend sin MSW contra el backend real.
