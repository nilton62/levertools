# Backend Levertools — Documentación de requisitos

Esta carpeta define **qué debe construir el backend** para sustituir la API mock de `Front` sin romper sus pantallas, y **cómo debe construirse** para cumplir requisitos de seguridad, integridad y operación.

## Estado

- Backend MVP implementado en `src/` sobre Node 26 + TypeScript 6 + Express 5 + PostgreSQL 19 (Kysely), con Docker para la API, tests de integración y documentación de operación.
- Publicación estática integrada: `POST /api/funnels/:id/publish` renderiza a S3 y crea/actualiza Distribution Tenants de CloudFront SaaS Manager; los dominios personalizados usan certificado gestionado de CloudFront, `www` canónico y redirección apex 301.
- El frontend React de `../Front` consume la API real (MSW queda solo como fixture legacy). El contrato HTTP se documenta en `requirements/02-api-contract.md`; cualquier cambio debe seguir siendo compatible con `../Front/src/lib/api/`.
- La integración local funciona con `PUBLISH_DRIVER=aws` contra AWS real o `PUBLISH_DRIVER=mock` en tests; el despliegue en EC2 y Cloudflare Pages sigue pendiente de permisos/accesos (ver `infrastructure/18-publishing-integration-report.md`).
- **Implementado en backend/BD y frontend (2026-12-24)**: verificación de email al registrarse y recuperación de contraseña mediante códigos OTP de 6 dígitos enviados con Resend; especificación en `requirements/11-auth-email-codes.md` y ADR `decisions/0009-resend-auth-codes.md`. `../Front` ya incluye `/verify-email`, reenvío de código, login con `email_not_verified` y reset por código.
- **Despliegue de producción pendiente (requisito 2026-12-25)**: [`requirements/12-ec2-single-instance-deployment.md`](requirements/12-ec2-single-instance-deployment.md) define una única EC2 en `us-east-2` con 2 contenedores Docker (`api` + `postgres`), Caddy en el host, frontend en Cloudflare Workers y frontend/API en `app.levertools.com`/`api.levertools.com`. Estado verificado 2026-12-25: permisos EC2 OK; faltan permisos IAM de rol/instance profile y token/acción manual de Cloudflare DNS/Workers.

## Fuentes de verdad

Convención de rutas: las rutas del frontend se escriben desde la raíz de `Backend/` (`../Front/...`), no desde el archivo actual.

Leer en este orden:

1. `../Front/src/lib/api/client.ts` — rutas, métodos y cuerpos reales que llama la SPA.
2. `../Front/src/lib/api/types.ts` — formas TypeScript que el frontend consume.
3. `../Front/src/mocks/handlers.ts` — comportamiento mock actual, status y errores.
4. `../Front/docs/design/domain-model.md` — entidades, relaciones e invariantes.
5. `../Front/docs/builder/schema.md` — `PageSchema`, bloques, estilos y validación.
6. `../Front/docs/design/flows/` y `screens/` — flujos, estados y criterios de aceptación.
7. `../Front/docs/builder/ai-generation.md` y `static-export.md` — IA y publicación/export.

Si un documento de producto contradice el cliente actual, **el cliente ejecutable manda**; la contradicción se anota en `requirements/02-api-contract.md`.

## Stack objetivo

Verificado el **2026-12-12**. Detalle y justificación en [`architecture/01-stack.md`](architecture/01-stack.md).

- Node.js **26.15.0** LTS (Lithium), npm 11.21.3.
- TypeScript **6.0.3** (última compatible con `typescript-eslint`; TypeScript 7.0.2 aún no lo soporta).
- Express **5.3.0**.
- PostgreSQL **19.0**, `pg` 8.23.1, Kysely 0.28.20.
- Redis **opcional** (`ioredis` 6.1.1, `rate-limit-redis` 6.0.2). El stack DB-only actual no lo incluye; sin Redis el rate limiting es en memoria (una instancia).
- Zod **4.6.7**, Argon2 **0.45.2**, Helmet **9.0.0**.
- Email transaccional: **Resend** 6.51.2 (SDK oficial para OTP de auth; `nodemailer`/SMTP queda como fallback de desarrollo).
- Pino **10.4.0**, OpenAPI generado con Zod.
- Vitest **5.1.2**, Supertest **7.3.2**, Testcontainers **12.2.2**.
- Docker: solo API; PostgreSQL externo en `../DB`. Ver `requirements/10-docker-runtime.md`.

## Índice

### Producto
- [`product/scope.md`](product/scope.md) — alcance, personas, objetivos y fuera de alcance.

### Requisitos
- [`requirements/01-domain-model.md`](requirements/01-domain-model.md) — entidades, campos, relaciones e invariantes.
- [`requirements/02-api-contract.md`](requirements/02-api-contract.md) — endpoints, status, errores y compatibilidad.
- [`requirements/03-auth-tenancy.md`](requirements/03-auth-tenancy.md) — sesiones, RBAC, permisos y aislamiento por workspace.
- [`requirements/04-security.md`](requirements/04-security.md) — validación, CSRF, CORS, rate limiting, secretos, webhooks, IA y auditoría.
- [`requirements/05-funnels-publishing.md`](requirements/05-funnels-publishing.md) — funnels, builder, autosave, publicación, páginas públicas y leads.
- [`requirements/06-domains-integrations-ai.md`](requirements/06-domains-integrations-ai.md) — dominios, DNS, OAuth, webhooks y asistente IA.
- [`requirements/07-settings-dashboard.md`](requirements/07-settings-dashboard.md) — settings, sesiones, dashboard y métricas.
- [`requirements/08-non-functional.md`](requirements/08-non-functional.md) — rendimiento, disponibilidad, límites, privacidad y observabilidad.
- [`requirements/09-testing-acceptance.md`](requirements/09-testing-acceptance.md) — matriz de pruebas, CI y criterios de aceptación.
- [`requirements/10-docker-runtime.md`](requirements/10-docker-runtime.md) ? Docker del backend, healthchecks y base de datos externa.
- [`requirements/11-auth-email-codes.md`](requirements/11-auth-email-codes.md) - verificación de email y recuperación con códigos OTP vía Resend (API, BD, seguridad, pruebas y frontend implementados).
- [`requirements/12-ec2-single-instance-deployment.md`](requirements/12-ec2-single-instance-deployment.md) — requerimiento de despliegue en una sola EC2: backend + PostgreSQL (2 contenedores Docker), Caddy en host y frontend en Cloudflare Workers.
- [`changelog.md`](changelog.md) ? cambios relevantes de comportamiento, contrato, datos y operaci?n.

### Arquitectura
- [`architecture/01-stack.md`](architecture/01-stack.md) — versiones, alternativas y scripts.
- [`architecture/02-system.md`](architecture/02-system.md) — monolito modular, flujo de petición, jobs y despliegue.
- [`architecture/03-data-model.md`](architecture/03-data-model.md) — esquema PostgreSQL, índices, constraints y RLS.
- [`architecture/04-threat-model.md`](architecture/04-threat-model.md) — activos, actores, amenazas y controles.

### Infraestructura AWS
- [`infrastructure/README.md`](infrastructure/README.md) — índice de la infraestructura de publicación con CloudFront SaaS Manager (estado, fases y alcance).
- [`infrastructure/01-aws-access-cli.md`](infrastructure/01-aws-access-cli.md) — acceso por AWS CLI, perfil local `levertools`, `.env`, regiones y backend remoto.
- [`infrastructure/02-architecture.md`](infrastructure/02-architecture.md) — arquitectura objetivo, diagrama, inventario y flujos.
- [`infrastructure/03-cloudfront-saas-manager.md`](infrastructure/03-cloudfront-saas-manager.md) — Multi-Tenant Distribution, Connection Group, Distribution Tenants y parámetros.
- [`infrastructure/04-s3-publishing.md`](infrastructure/04-s3-publishing.md) — buckets, estructura S3, OAC, publicación, actualización y rollback.
- [`infrastructure/05-security-multitenant.md`](infrastructure/05-security-multitenant.md) — aislamiento multi-tenant, cache poisoning/leakage, Host header, path traversal y TLS.
- [`infrastructure/06-domains-ssl.md`](infrastructure/06-domains-ssl.md) — subdominios, dominios externos, apex, certificados gestionados/compartidos y estados.
- [`infrastructure/07-cache-performance.md`](infrastructure/07-cache-performance.md) — cache policies, compresión, HTTP/2/3, errores e invalidaciones.
- [`infrastructure/08-terraform-iac.md`](infrastructure/08-terraform-iac.md) — Terraform, módulos, estado remoto y frontera con el backend.
- [`infrastructure/09-iam-and-credentials.md`](infrastructure/09-iam-and-credentials.md) — IAM de mínimo privilegio, credenciales y rotación.
- [`infrastructure/10-audit-report.md`](infrastructure/10-audit-report.md) — informe de auditoría de la cuenta `024902988681` y bloqueos.
- [`infrastructure/11-design-decisions.md`](infrastructure/11-design-decisions.md) — decisiones, alternativas y plan de implementación.
- [`infrastructure/12-validation-and-runbooks.md`](infrastructure/12-validation-and-runbooks.md) — matriz de validación, altas de dominio, recuperación y operación.
- [`infrastructure/13-costs-and-quotas.md`](infrastructure/13-costs-and-quotas.md) — cuotas actuales y estimación de costos (incluida la EC2 única del backend).
- [`infrastructure/15-aws-account-plan-analysis.md`](infrastructure/15-aws-account-plan-analysis.md) — análisis Free vs Paid vs Advanced, SCP regional y recomendación técnica.
- [`infrastructure/16-iam-levertools-agent-policy.md`](infrastructure/16-iam-levertools-agent-policy.md) — política IAM mínima (JSON validado) para que `levertools-agent` implemente la infraestructura.
- [`infrastructure/17-phase-3a-implementation-report.md`](infrastructure/17-phase-3a-implementation-report.md) — implementación y validación de la Fase 3A (S3 + CloudFront SaaS Manager + ACM).
- [`infrastructure/18-publishing-integration-report.md`](infrastructure/18-publishing-integration-report.md) — integración backend/frontend de publicación S3 + CloudFront y validación real.

### Entrega
- [`roadmap.md`](roadmap.md) — fases, dependencias y criterios de salida.
- [`decisions/0001-stack.md`](decisions/0001-stack.md) — ADR de stack y compatibilidad.
- [`decisions/0005-adcombo-integration.md`](decisions/0005-adcombo-integration.md) — ADR de integración Adcombo (Orders API v2, API key cifrada y pedidos desde landing).
- [`decisions/0006-aws-cloudfront-saas-manager.md`](decisions/0006-aws-cloudfront-saas-manager.md) — ADR de publicación con CloudFront SaaS Manager y Terraform.
- [`decisions/0007-backend-single-ec2-docker.md`](decisions/0007-backend-single-ec2-docker.md) — ADR de backend en EC2 única con Docker, frontend en Cloudflare y dominios de funnels.
- [`decisions/0008-static-publishing-backend-integration.md`](decisions/0008-static-publishing-backend-integration.md) — ADR de publicación estática integrada y dominios personalizados.
- [`decisions/0009-resend-auth-codes.md`](decisions/0009-resend-auth-codes.md) - ADR de Resend y códigos OTP para verificación de correo y recuperación de contraseña (implementado backend/BD).

## Convenciones

- API base: `/api` (no introducir `/v1` sin actualizar el frontend).
- JSON `camelCase`; IDs UUID string; fechas ISO 8601 UTC; dinero en centavos.
- Mensajes de error visibles en español; claves de código y campos en inglés.
- Errores siempre con `message` (el cliente `ApiError` lo lee) y `code`/`requestId` adicionales.
- Toda operación de workspace se autoriza en servidor; nunca se confía en `workspaceId` del cliente.
- No se almacenan tokens en `localStorage` ni `sessionStorage`; la sesión va en cookie `HttpOnly`.

## Regla para agentes

Antes de implementar una parte, cargar la skill correspondiente de `.opencode/skills/` (por ejemplo `backend-architecture`, `authentication-session-security`, `authorization-access-control`, `saas-multitenancy-isolation`, `database-security-integrity`, `api-design-standards`). No cargar las 19 skills si la tarea solo toca una capa. `backend-docs-maintenance` es obligatoria al cerrar cualquier cambio de backend.
