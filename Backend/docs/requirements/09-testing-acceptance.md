# Pruebas y criterios de aceptación

## Herramientas

- Vitest 5.1.2 + `@vitest/coverage-v8`.
- Supertest 7.3.2 para HTTP contra la app real.
- Testcontainers 12.2.2 (`@testcontainers/postgresql`, `@testcontainers/redis`) para integración.
- Playwright para E2E de flujos críticos si se añade; el frontend ya lo contempla.
- ESLint 10.17.0 + typescript-eslint 8.75.0 + Prettier 3.10.2.
- SAST (CodeQL/Semgrep), DAST (ZAP), secret scanning y `npm audit`/OSV.

## Pirámide

| Nivel | Qué prueba | Infraestructura |
| --- | --- | --- |
| Unit | Reglas puras, validadores, sanitización, firma HMAC, mappers | Sin I/O |
| Integración | HTTP → app → PostgreSQL/Redis reales, transacciones, RLS | Testcontainers |
| Contrato | OpenAPI/schemas, status, errores, campos | App real |
| E2E | Registro → crear → editar → publicar → lead | Entorno desechable |
| Seguridad | Authz, IDOR, CSRF, rate limit, injection, webhooks | Real o contenedores |
| Rendimiento | p95, concurrencia, pool, colas | Datos realistas |

## Matriz obligatoria de autorización

Por recurso (`funnel`, `domain`, `integration`, `settings`, `session`) y acción (`read`, `create`, `update`, `delete`, `publish`, `connect`, `manage`):

- owner/admin/member × propio/ajeno × mismo/otro workspace.
- Anónimo → 401.
- Autenticado sin permiso → 403/404 según convención.
- Recurso inexistente vs recurso de otro tenant: no filtrar existencia.
- Batch/export/download: IDs mixtos deben fallar completos.
- Jobs/webhooks: tenant manipulado debe rechazarse.
- Cambio de rol/revocación debe surtir efecto.

## Pruebas de autenticación y sesión

- Login válido, inválido, email desconocido, timing similar, rate limit.
- Registro válido, email duplicado, password corta, payload extra.
- Cookie flags, `__Host-`, expiración absoluta/inactividad.
- Logout revoca; replay de cookie vieja falla.
- Cambio de contraseña revoca otras sesiones.
- Reset: token válido, expirado, reutilizado, de otro usuario (flujo actual legacy).
- CSRF: ausente, inválido, válido; Origin distinto.
- Refresh/rotación y detección de reuse si aplica.
- MFA fase 2: challenge, recovery code, rate limit.
- OTP/Resend (implementado, ver `11-auth-email-codes.md`): registro sin sesión y correo capturado por mailer fake; fallo de envío revierte creación; verificación correcta/incorrecta/expirada/consumida/max intentos; reenvío invalida el código anterior y respeta cooldown; login no verificado `403 email_not_verified`; forgot genérico con/sin cuenta; reset por código de un solo uso que revoca sesiones; código de verificación no sirve para reset ni viceversa; códigos nunca en logs/respuestas. Cubierto en `tests/integration/api.test.ts` (23 tests en total).

## Pruebas de datos e integridad

- Constraints, FKs, unique, check.
- Transacciones: rollback ante error; no estados parciales.
- Concurrencia: dos PATCH, lost update documentado, deadlock retry.
- Soft delete: excluido de listados y público; restauración administrativa.
- Publicación: snapshot inmutable, slug estable, draft no servido.
- RLS: tenant set/unset/wrong, rol owner, `FORCE ROW LEVEL SECURITY`.
- Migraciones: up/down o forward-fix, snapshot realista, `lock_timeout`.

## Pruebas de inyección y validación

- SQLi en strings, filtros, sort, IDs; siempre parametrizado.
- Sort/column allowlist; intento de `DROP`/`UNION`/comentarios.
- XSS en texto enriquecido, props, errores, página pública.
- Prototype pollution (`__proto__`, `constructor`).
- Mass assignment (`role`, `workspaceId`, `plan`, `conversions`, `ownerId`).
- SSRF en webhooks y URLs de imagen; localhost, privadas, metadata, redirects, DNS rebinding.
- Path traversal/uploads: extensión/MIME falsos, SVG, tamaño, doble extensión.
- ReDoS y payloads gigantes/profundos.

## Pruebas de publicación y dominios

- Preflight: sin nombre, sin pasos, sin contenido, sin dominio, dominio pending/error.
- Publish: idempotencia, doble clic, fallo de render, rollback de estado.
- URL pública: 200 para published, 404 para draft/archived/borrado.
- Dominio: formato, duplicado, reservado, IDN, apex/subdominio.
- Verificación: TXT/CNAME correctos/incorrectos, timeout, error, reintento.
- Principal: único, cambio, borrado del principal.
- TLS/enrutamiento por Host; dominio desconocido 404.
- Cache/invalidación al republicar/despublicar.

## Pruebas de IA

- Provider fake determinista; no llamar al proveedor real en CI.
- Validación de schema: bloques permitidos, límites, URLs, HTML.
- Prompt malicioso/prompt injection no altera el sistema.
- Timeout, 429, 5xx, respuesta inválida → error seguro y prompt conservado.
- Cuotas por plan, rate limit, coste máximo.
- Auditoría guarda prompt/modelo/estado sin filtrar secretos.

## Pruebas de webhooks

- Firma válida/inválida/tamper; comparación timing-safe.
- Timestamp viejo/futuro; replay.
- Evento duplicado → un solo efecto.
- Out-of-order; retries/backoff; `Retry-After`.
- SSRF en URL de destino; redirects.
- Worker idempotente; dead-letter.

## Contrato y OpenAPI

- Generar OpenAPI 3.1 desde Zod; validar requests/responses.
- Test que falle si un campo requerido desaparece o cambia de tipo.
- Ejemplos de error y status.
- Verificar compatibilidad con `Front/src/lib/api/client.ts` y `types.ts`.

## CI

Orden mínimo:

```text
install (npm ci)
→ lint
→ typecheck
→ unit
→ integration (Postgres/Redis)
→ security tests
→ contract/OpenAPI
→ build
→ smoke
```

- Bloquear en errores, vulnerabilidades high/critical, secretos nuevos y fallos de authz.
- No usar `test.skip` en pruebas de seguridad.
- Publicar reporte de cobertura y SBOM por release.
- Escaneos programados, no solo en PR.

## Escenarios de aceptación (derivados de Front)

### Auth
- [x] Registro crea cuenta sin sesión, envía OTP y devuelve `202 verification_required`; la sesión se crea con `verify-email` (implementado).
- [x] OTP/Resend (implementado): registro `202 verification_required` sin cookie; `verify-email` correcto devuelve `AuthResponse` + cookie; login sin verificar devuelve `403 email_not_verified`; forgot/reset por código funciona con un solo uso y revoca sesiones; reenvío y rate limits funcionan; no se filtran cuentas ni códigos.
- [ ] Login inválido devuelve error genérico y 401.
- [ ] `returnTo` externo se ignora (frontend).
- [ ] Recarga mantiene sesión vía cookie/`/auth/me`.
- [ ] Logout revoca y redirige.

### Funnels
- [ ] Crear blank/template/ai y abrir builder.
- [ ] Autosave guarda y muestra estado; error conserva cambios.
- [ ] Reordenar/duplicar/eliminar pasos y bloques persiste.
- [ ] Duplicar funnel no copia métricas.
- [ ] Eliminar oculta y despublica.

### Publicación
- [ ] Preflight muestra faltantes.
- [ ] Publicar genera URL estable y estado published.
- [ ] Fallo conserva draft.
- [ ] Página pública sirve snapshot y captura lead.
- [ ] Republicar actualiza contenido sin cambiar URL.

### Dominios
- [ ] Alta pending + instrucciones DNS reales.
- [ ] Verificar activa; error permite reintentar.
- [ ] Solo un principal.
- [ ] Funnel no publica con dominio inactivo.

### Integraciones
- [ ] OAuth conecta y guarda tokens cifrados.
- [ ] Desconectar revoca y conserva histórico.
- [ ] Webhook firmado, reintentado e idempotente.

### IA
- [ ] Prompt genera propuesta válida.
- [ ] Aplicar reemplaza paso con confirmación/undo en frontend.
- [ ] Error permite reintentar sin perder prompt.
- [ ] Cuota/rate limit responde 429.

### Settings/dashboard
- [ ] Settings guarda y refleja cambios.
- [ ] Sesiones listadas/revocadas.
- [ ] Dashboard con datos reales y empty state.
- [ ] Member solo lectura donde corresponda.

## Definición de Done por endpoint

- Contrato Zod + OpenAPI.
- Autorización y tenant testeados.
- Validación y límites.
- Errores con `message`/`code`/`requestId`.
- Auditoría si es sensible.
- Tests unit/integration/security.
- Documentación actualizada.
- Sin secretos/PII en logs.

## Evidencia

No afirmar “seguro” sin evidencia. Adjuntar al PR/release: comandos ejecutados, commit, entorno, resultados de tests/escaneos y riesgos residuales.
