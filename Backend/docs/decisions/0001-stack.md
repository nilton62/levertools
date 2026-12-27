# ADR 0001 — Stack del backend

- **Estado**: propuesto (previo al scaffold)
- **Fecha**: 2026-12-12
- **Área**: runtime, framework, datos y tooling
- **Relacionado**: `architecture/01-stack.md`

## Contexto

El frontend es una SPA React que llama a `/api/*` y hoy usa MSW. El backend debe sustituir esos handlers sin cambiar pantallas, soportar multitenancy, publicación real, dominios, integraciones y IA, y ser operable por un equipo pequeño.

Restricciones:

- Node.js/TypeScript.
- Express como framework HTTP solicitado.
- PostgreSQL como base relacional.
- Sesiones seguras con cookies `HttpOnly`, no tokens en storage.
- IA solo desde el servidor, sin claves en el cliente.
- Despliegue inicial en una región, con posibilidad de escalar horizontalmente.

## Decisión

- Node.js 26.15.0 LTS.
- TypeScript 6.0.3 (no 7.0.2 por incompatibilidad declarada de `typescript-eslint` 8.75.0).
- Express 5.3.0.
- PostgreSQL 19.0 + `pg` 8.23.1 + Kysely 0.28.20.
- Redis/ioredis/BullMQ opcionales/futuros. El stack DB-only actual usa rate limiting en memoria.
- Zod 4.6.7 para contratos y configuración.
- Sesiones opacas en PostgreSQL; Argon2id para contraseñas; `jose` solo para tokens de servicio justificados.
- Pino 10.4.0 + pino-http 11.0.0 para observabilidad.
- Vitest 5.1.2 + Supertest 7.3.2 + Testcontainers 12.2.2 para pruebas.
- OpenAPI 3.1 generado con `@asteasolutions/zod-to-openapi` 9.1.0.

## Consecuencias

### Positivas

- Stack estable y ampliamente soportado.
- SQL explícito para RLS, constraints y auditoría.
- Rate limiting y jobs distribuidos desde el inicio.
- Contratos validados y OpenAPI generado de la misma fuente.

### Negativas / riesgos

- Kysely es 0.x; fijar versión y cubrir queries críticas con tests.
- TypeScript 7 queda pendiente hasta que el lint lo soporte.
- Express 5 exige revisar middleware antigua y tipos `@types/express` 5.
- Postgres 19 es muy reciente; verificar compatibilidad del proveedor gestionado antes de producción.

## Alternativas

- **Prisma 8 RC**: descartado por ser release candidate; Prisma 7.10.1 estable era posible, pero menos directo para RLS/SQL.
- **Drizzle 0.45.4**: viable; se prefiere Kysely por control de SQL y transacciones.
- **Fastify**: descartado por requisito explícito de Express.
- **JWT en cookie/localStorage**: descartado por revocación y superficie de ataque; sesión opaca.

## Criterios de revisión

- Revisar TypeScript 7 cuando `typescript-eslint` amplíe su peer range.
- Revisar Express 6 cuando haya release estable.
- Revisar Postgres 19 tras confirmar soporte del hosting gestionado.
- Revisar Kysely al alcanzar 1.0.
