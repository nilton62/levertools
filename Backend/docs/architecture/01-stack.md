# Stack tecnológico del backend

Versiones consultadas el **2026-12-12** con `npm view <paquete> version`, la tabla de releases de Node.js y el sitio oficial de PostgreSQL. Fijar versiones exactas en `package-lock.json`; revisar de nuevo antes del scaffold.

## Runtime y lenguaje

| Componente | Versión objetivo | Notas |
| --- | --- | --- |
| Node.js | **26.15.0** LTS "Lithium" | Activo; `@types/node` 26.6.12. Fallback: 24.24.0 (maintenance LTS) |
| npm | 11.21.3 | Incluido con Node 26.15.0 |
| TypeScript | **6.0.3** | `typescript@7.0.2` es `latest`, pero `typescript-eslint@8.75.0` declara peer `<6.1.0`; no adoptar TS 7 hasta que el lint lo soporte |
| tsx (dev) | 4.23.15 | Ejecutar TS en desarrollo; producción compila con `tsc` |
| Express | **5.3.0** | Última estable; no existe 6.x estable |
| Zod | **4.6.7** | Validación de entrada, config y schemas de IA |
| Kysely | **0.29.9** | Query builder tipado y transacciones; SQL explícito para RLS |
| `pg` | **8.23.1** | Driver PostgreSQL y pool |
| PostgreSQL | **19.0** | Última major estable (19.0, 2026-11-19) |
| Redis | **opcional** | Rate limiting distribuido/cach?; no incluido en el stack DB-only actual |
| `ioredis` | **6.1.1** | Cliente Redis opcional |
| BullMQ | **6.7.14** | Jobs futuros; no se usa en el MVP DB-only |

## Seguridad y HTTP

| Paquete | Versión | Uso |
| --- | --- | --- |
| `argon2` | 0.45.2 | Hash de contraseñas Argon2id |
| `jose` | 6.3.1 | JWT/JWE solo si se justifica; no es la sesión principal |
| `helmet` | 9.0.0 | Cabeceras de seguridad y CSP |
| `cors` | 2.8.6 | Allowlist exacta de orígenes |
| `cookie-parser` | 1.4.7 | Lectura de cookies de sesión/CSRF |
| `csrf-csrf` | 4.1.0 | CSRF para mutaciones con cookie |
| `express-rate-limit` | 8.7.6 | Rate limiting por endpoint |
| `rate-limit-redis` | 6.0.2 | Store distribuido para rate limiting |
| `multer` | 2.5.0 | Subida de archivos (memoria temporal) |
| `file-type` | 22.3.0 | Detección real de MIME por magic bytes |
| `sanitize-html` | 2.18.2 | Sanitización de HTML enriquecido |
| `nodemailer` | 10.6.6 | Email transaccional por SMTP; fallback de desarrollo/tests (no transporte de producción del flujo OTP) |
| `resend` | 6.51.2 | SDK oficial de Resend para correos de verificación de email y recuperación de contraseña (ver `requirements/11-auth-email-codes.md`) |
| `parse5` | 8.0.0 | An?lisis/extracci?n de bloques editables desde HTML libre |
| `openai` | 7.74.0 | SDK compatible con OpenAI; DeepSeek como proveedor actual (JSON mode) |
| `@aws-sdk/client-s3` | 3.1196.0 | Publicación de sitios en S3 (us-east-2) |
| `@aws-sdk/client-cloudfront` | 3.1196.0 | Distribution Tenants, invalidaciones y certificados gestionados vía CloudFront |

## Observabilidad y contrato

| Paquete | Versión | Uso |
| --- | --- | --- |
| `pino` | 10.4.0 | Logs estructurados JSON |
| `pino-http` | 11.0.0 | Logs de peticiones y request IDs |
| `@asteasolutions/zod-to-openapi` | 9.1.0 | Generar OpenAPI 3.1 desde Zod |
| `swagger-ui-express` | 5.0.1 | UI de documentación en entornos no públicos |
| `compression` | 1.8.2 | Compresión HTTP (opcional si el proxy lo hace) |

Alternativa de UI de API: `@scalar/express-api-reference` 0.10.48. Elegir una; no ambas.

## Calidad

| Paquete | Versión |
| --- | --- |
| `vitest` | 5.1.2 |
| `@vitest/coverage-v8` | 5.1.2 |
| `supertest` | 7.3.2 |
| `testcontainers` | 12.2.2 |
| `@testcontainers/postgresql` | 12.2.2 |
| `@testcontainers/redis` | 12.2.2 (opcional/futuro) |
| `eslint` | 10.17.0 |
| `typescript-eslint` | 8.75.0 |
| `eslint-config-prettier` | 10.2.0 |
| `globals` | 17.15.0 |
| `prettier` | 3.10.2 |
| `pino-pretty` | 13.2.0 (solo dev) |

## Por qué este stack

- **Express 5** es la línea estable actual y mantiene el modelo de middleware conocido; Express 6 no está publicado como estable.
- **Kysely + SQL** permite transacciones explícitas, RLS y queries auditables, sin ocultar SQL detrás de un ORM. Prisma 8 está en `rc`; `@prisma/client` 7.10.1 es estable, pero se prefiere Kysely para RLS y control de SQL.
- **PostgreSQL 19** es la última major soportada y encaja con constraints, RLS, índices parciales y auditoría.
- **Redis + BullMQ** quedan como infraestructura opcional/futura. El stack local DB-only no los incluye; el rate limiting cae a memoria en una sola instancia.
- **TypeScript 6.0.3** es la última versión que el lint actual soporta; adoptar TS 7.0.2 exigiría cambiar/reemplazar `typescript-eslint`. Se revisará cuando exista soporte.
- **Sesiones opacas** en PostgreSQL, no JWT de navegador. `jose` queda para tokens de servicio o casos justificados.

## Alternativas descartadas

| Alternativa | Motivo |
| --- | --- |
| Prisma 8 RC | No es estable; no usar RC en producción |
| Drizzle 0.45.4 | Válido, pero Kysely encaja mejor con SQL/RLS explícito |
| Fastify | Excelente, pero el requisito pide Express |
| Next.js API routes | El frontend es SPA y el backend es separado |
| JWT en `localStorage` | Prohibido por seguridad; sesión opaca en cookie |
| MongoDB | El dominio es relacional y requiere constraints/transacciones |
| Rate limiting en memoria | No soporta múltiples instancias |

## Scripts actuales

Definidos en `package.json` y operativos en el backend:

```bash
npm ci
npm run dev
npm run build
npm run start
npm run typecheck
npm run lint
npm run format
npm run test
npm run test:unit
npm run test:integration
npm run test:security
npm run test:e2e
npm run db:migrate
npm run db:rollback
npm run openapi:generate
npm run audit
```

## Variables de entorno

Validar al arranque con Zod; fallar si falta algo. Nunca registrar valores.

```text
NODE_ENV
PORT
DATABASE_URL
REDIS_URL
SESSION_SECRET
CSRF_SECRET
ENCRYPTION_KEY_B64
PUBLIC_APP_URL
PLATFORM_DOMAIN
CNAME_TARGET
APEX_IP
CORS_ORIGINS
TRUST_PROXY
LOG_LEVEL
AI_PROVIDER
BUILDER_IA_DEEPSEEK
OPENAI_API_KEY
AI_MODEL
MAIL_TRANSPORT
RESEND_API_KEY
MAIL_FROM
MAIL_REPLY_TO
SMTP_URL
S3_ENDPOINT
S3_REGION
S3_BUCKET
S3_ACCESS_KEY_ID
S3_SECRET_ACCESS_KEY
```

Para desarrollo local se puede usar `node --env-file=.env`; no commitear `.env` ni secretos. `MAIL_TRANSPORT=resend` con `RESEND_API_KEY` y `MAIL_FROM` de dominio verificado es obligatorio en producción para el flujo OTP; `smtp`/`disabled` quedan para desarrollo/tests.

## Política de actualización

- Dependencias con lockfile y `npm ci` en CI.
- Revisar advisories semanalmente y antes de cada release.
- No actualizar majors sin tests de integración y revisión de breaking changes.
- TypeScript 7, Express 6 y Prisma 8 se reevalúan cuando sean estables y compatibles con el lint/testing.
