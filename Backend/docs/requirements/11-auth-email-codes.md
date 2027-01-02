# Verificación de correo y recuperación con códigos OTP (Resend)

- **Estado**: **implementado en backend, PostgreSQL y frontend el 2026-12-24**.
- **Alcance**: backend, PostgreSQL y pantallas de auth de `../Front` (`/verify-email`, login, forgot, reset) adaptadas al contrato OTP.
- **Relacionado**: `02-api-contract.md`, `03-auth-tenancy.md`, `04-security.md`, `01-domain-model.md`, `09-testing-acceptance.md`, `10-docker-runtime.md`, `../architecture/03-data-model.md`, `../decisions/0009-resend-auth-codes.md`.

> El registro ya no crea sesión: devuelve `202 verification_required` y envía un OTP de 6 dígitos por Resend. La recuperación de contraseña usa `{email,code,password}`; el flujo de enlace `?token=` fue reemplazado. El frontend ya implementa `/verify-email`, reenvío, login con `email_not_verified` y reset por código.

## Objetivo

1. Al registrarse, el usuario debe verificar su correo con un código de un solo uso enviado por Resend antes de obtener una sesión.
2. Si el usuario olvidó su contraseña, debe poder solicitar un código por correo y restablecerla sin usar enlaces con tokens en la URL.
3. Los códigos deben almacenarse de forma segura, tener expiración corta, límite de intentos, reenvío controlado y no filtrar la existencia de cuentas.

## Decisiones funcionales

- Código OTP numérico de **6 dígitos**.
- El registro crea usuario, workspace, membership y preferencias, pero **no crea sesión ni cookie** hasta verificar el correo.
- La verificación exitosa marca `users.email_verified_at`, consume el código y crea la sesión devolviendo `AuthResponse` + cookie + `csrfToken`.
- El login con contraseña correcta de un usuario no verificado responde `403 email_not_verified` sin sesión.
- La recuperación de contraseña usa código enviado por correo; el flujo de enlace `?token=` queda reemplazado.
- El restablecimiento exitoso de contraseña revoca todas las sesiones activas del usuario y limpia la cookie.
- Los endpoints nuevos de auth sin sesión quedan excluidos de CSRF, igual que login/register/forgot/reset actuales.

## Contrato API implementado

Base: `/api/auth`. Todos los cuerpos son JSON y se validan con Zod (`.strict()`).

| Método | Ruta | Body | Respuesta | Errores principales |
| --- | --- | --- | --- | --- |
| POST | `/register` | `{name,email,password}` | `202 { status:"verification_required", email, expiresInSeconds, resendAfterSeconds }` sin `Set-Cookie` | `409 email_unavailable`, `422 validation_failed`, `429 rate_limited`, `503 email_delivery_failed` |
| POST | `/verify-email` | `{email,code}` | `200 AuthResponse` + cookie de sesión + `csrfToken` | `400 invalid_verification_code`, `409 email_already_verified`, `422`, `429` |
| POST | `/verify-email/resend` | `{email}` | `202 { message }` genérico siempre | `422`, `429` |
| POST | `/login` | `{email,password}` | `200 AuthResponse` + cookie si está verificado | `401 invalid_credentials`; `403 email_not_verified` si la contraseña es correcta pero falta verificar |
| POST | `/forgot-password` | `{email}` | `202 { message }` genérico siempre | `422`, `429` |
| POST | `/reset-password` | `{email,code,password}` | `204` | `400 invalid_reset_code`, `422`, `429` |

Notas de contrato:

- `register` deja de devolver `201 AuthResponse`; el frontend debe mostrar la pantalla de ingreso de código.
- `verify-email` usa email normalizado + código; no recibe `userId` ni tokens opacos.
- `reset-password` deja de aceptar `{ token, password }`; pasa a `{ email, code, password }`.
- Códigos de error nuevos: `email_not_verified`, `email_already_verified`, `invalid_verification_code`, `invalid_reset_code`, `email_delivery_failed`.
- Los errores de código incorrecto/expirado/usado comparten el mismo `400` y mensaje en español, sin distinguir el motivo.
- `email` se normaliza a minúsculas en todas las rutas.
- La contraseña mantiene la política actual: mínimo 12 caracteres, máximo 1.024 bytes, Argon2id.

## Flujos detallados

### Registro

1. Validar body y comprobar email único; mantener la respuesta de conflicto actual.
2. En una transacción crear workspace, usuario con `email_verified_at = null`, membership `owner` y preferencias de notificación.
3. Generar código de 6 dígitos y persistir solo su HMAC con propósito `email_verification`, expiración 10 minutos.
4. Enviar correo con Resend (o transporte configurado) con plantilla HTML + texto plano en español.
5. Si el envío falla, revertir la creación de usuario/workspace/código y devolver `503 email_delivery_failed` para permitir reintento.
6. Responder `202` sin cookie, sin sesión y sin `csrfToken`.

### Verificación de correo

1. Normalizar email y localizar usuario no eliminado; si no existe, ejecutar trabajo dummy equivalente y responder `400 invalid_verification_code`.
2. En transacción, bloquear el código activo (`FOR UPDATE`) para usuario + propósito `email_verification`.
3. Si no hay código activo, está expirado o consumido, o se agotaron intentos: responder el error genérico; si está expirado, consumirlo.
4. Comparar HMAC en tiempo constante; si falla, incrementar `attempts` y, al alcanzar `max_attempts`, consumir el código.
5. Si coincide: marcar código consumido, fijar `users.email_verified_at = now()`, invalidar cualquier otro código activo del usuario y crear sesión con el flujo actual de cookies/CSRF.
6. Devolver `AuthResponse` + cookie + `csrfToken`; auditar sin código.

### Reenvío de verificación

1. Recibir email y responder siempre `202` genérico para no enumerar cuentas.
2. Si el usuario existe, no está verificado y no está en cooldown de 60 segundos: en transacción consumir códigos activos anteriores, crear uno nuevo con nueva expiración y enviarlo.
3. Si el envío falla, registrar error operativo y mantener respuesta genérica; el usuario puede reintentar tras el cooldown.
4. Si el usuario ya está verificado o no existe, no enviar correo.

### Login

- Mantener verificación Argon2id y protección de timing actuales.
- Si la contraseña es incorrecta, responder siempre `401 invalid_credentials`.
- Si la contraseña es correcta y `email_verified_at` es nulo, responder `403 email_not_verified` con mensaje en español que indique revisar el correo; no crear sesión.
- El frontend podrá redirigir a la pantalla de verificación y ofrecer reenvío.

### Recuperación de contraseña

1. `forgot-password` responde siempre `202` genérico.
2. Si el usuario existe y no está eliminado, en transacción consumir códigos activos anteriores de propósito `password_reset`, crear código de 6 dígitos con expiración 15 minutos y enviarlo por correo.
3. Si el envío falla, registrar error operativo y mantener respuesta genérica.
4. `reset-password` valida email + código con la misma lógica atómica de intentos/expiración/consumo.
5. En éxito: actualizar `password_hash` con Argon2id, consumir código y cualquier otro código activo del usuario, revocar todas las sesiones del usuario y limpiar cookie; responder `204`.
6. Un código de recuperación no sirve para verificar email ni viceversa: el propósito forma parte de la consulta y del hash.

## Actualización 2026-01-02 — códigos para cambio de correo desde Settings

- Nuevos propósitos en `auth_codes.purpose`: `email_change` (código OTP de 6 dígitos enviado al correo **actual**, TTL 10 min) y `email_change_verified` (prueba aleatoria de un solo uso emitida tras verificar el código, TTL 15 min, `max_attempts = 1`).
- Migración **`017_email_change`** (`src/db/email-change-schema.ts`) reemplaza el `CHECK` de `auth_codes_purpose_check` para admitir los cuatro propósitos. Es aditiva sobre datos existentes.
- Plantilla nueva `emailChangeCodeEmail` en `src/emails/auth-codes.ts` (asunto "Código para cambiar tu correo en Levertools").
- Endpoints: `POST /api/settings/email/request-code`, `POST /api/settings/email/verify-code`, `PATCH /api/settings/email` (ver [`07-settings-dashboard.md`](07-settings-dashboard.md) y [`02-api-contract.md`](02-api-contract.md)). Auditoría: `settings.email_change_code_sent`, `settings.email_change_code_verified`, `settings.email_change_verification_failed`, `settings.email_changed`.
- Seguridad: el código solo se envía al correo actual; el nuevo correo nunca recibe ni ve el código. Errores genéricos (`invalid_email_change_code`) para código inválido/caducado; el token de cambio es de un solo uso y no se puede reutilizar.

## Base de datos

Migración objetivo: **`015_auth_codes`** (la última migración actual es `014_funnel_steps_root`).

```sql
CREATE TABLE IF NOT EXISTS auth_codes (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('email_verification', 'password_reset')),
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 10),
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX auth_codes_user_purpose_idx
  ON auth_codes (user_id, purpose, created_at DESC);

CREATE UNIQUE INDEX auth_codes_one_active_idx
  ON auth_codes (user_id, purpose)
  WHERE consumed_at IS NULL;
```

Reglas de datos:

- `users.email_verified_at` ya existe y sigue siendo la fuente de verdad de verificación.
- Backfill de migración: `UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL;` para no bloquear cuentas existentes; el usuario demo ya está verificado por seed.
- El código en claro nunca se guarda ni se registra en logs. Se guarda `HMAC-SHA256` con clave derivada de `SESSION_SECRET` (o secreto dedicado de servidor) e incluye `purpose`, `userId` y código en el mensaje.
- `code_hash` es `text`; la comparación se hace con `timingSafeEqual` sobre el HMAC calculado.
- Un solo código activo por `(user_id, purpose)` gracias al índice único parcial; antes de insertar uno nuevo se consumen los activos anteriores dentro de la misma transacción.
- `max_attempts` por defecto 5; al agotarse, el código se marca consumido y deja de servir.
- Códigos expirados o consumidos pueden limpiarse de forma oportunista al emitir/verificar o mediante tarea de mantenimiento; no se requiere job en el MVP.
- `provider_message_id` guarda el ID devuelto por Resend para trazabilidad; no es un secreto.
- Las tablas `password_reset_tokens` (actual) y `email_verification_tokens` (propuesta antigua) quedan obsoletas para el flujo nuevo. No borrar en la misma migración: dejar de usarlas y eliminarlas en limpieza posterior cuando el flujo esté estable.
- No se añaden columnas de código a `users` ni se exponen códigos/hashes en DTOs.

## Seguridad y límites

- Código de 6 dígitos generado con CSPRNG (`crypto.randomInt`), nunca con `Math.random`.
- Expiración: verificación de email **10 minutos**; recuperación **15 minutos**.
- Máximo **5 intentos** por código; al agotarse se invalida.
- Reenvío mínimo cada **60 segundos**.
- Rate limits objetivo:
  - `register`: mantener `5/hora por IP`.
  - `verify-email` y `reset-password`: `10 intentos / 15 min` por IP + email.
  - `verify-email/resend` y `forgot-password`: `3 / 15 min` por cuenta + `10 / hora` por IP.
  - `login`: mantener límite actual y no revelar si el email existe.
- Respuestas genéricas en `forgot-password`, `verify-email/resend` y errores de código; trabajo dummy para emails inexistentes.
- Verificación/consumo de códigos en transacción con bloqueo de fila; el mismo código no puede usarse dos veces ni en dos peticiones concurrentes.
- Un código de verificación de email no autentica por sí solo a otro usuario: siempre se resuelve el `userId` desde el email normalizado y el código se verifica contra ese `userId`.
- `reset-password` revoca todas las sesiones del usuario y limpia cookie; `verify-email` crea sesión nueva con cookie `HttpOnly; Secure; SameSite=Lax` (o `__Host-` en producción) y CSRF como el login actual.
- No registrar códigos, hashes, API keys de Resend, cookies ni cuerpos completos de correo.
- Auditoría (sin PII innecesaria ni códigos): `auth.verification_code_sent`, `auth.email_verified`, `auth.verification_failed`, `auth.password_reset_code_sent`, `auth.password_reset_failed`, `auth.password_reset_succeeded`, `auth.verification_resent`.
- Añadir `verify-email` y `verify-email/resend` a las exclusiones de CSRF de auth pública; no eximir rutas autenticadas.

## Integración Resend

### Proveedor y configuración

- SDK oficial `resend` en backend; fijar versión exacta en `package.json`/lockfile al implementar.
- Variables objetivo:
  - `MAIL_TRANSPORT=resend | smtp | disabled` (producción debe usar `resend`).
  - `RESEND_API_KEY=...` (secreto; obligatoria en producción con `MAIL_TRANSPORT=resend`).
  - `MAIL_FROM=Levertools <no-reply@dominio-verificado>` (remitente de dominio verificado en Resend).
  - `MAIL_REPLY_TO` opcional.
- El `MAIL_FROM` por defecto (`no-reply@levertools.com`) corresponde al dominio `levertools.com`, verificado en Resend con envío habilitado. Configurar SPF/DKIM y idealmente DMARC en el DNS del dominio.
- `nodemailer`/`SMTP_URL` pueden conservarse como transporte alternativo de desarrollo; no son el transporte de producción de este requisito.
- En producción, si `MAIL_TRANSPORT=resend` falta `RESEND_API_KEY` o `MAIL_FROM`, el arranque debe fallar claramente (`email_not_configured`/validación de config). En desarrollo/tests se permite `disabled` o mailer fake inyectado.
- Llamadas a Resend con timeout y sin reintento automático que duplique correos; mapear fallos a `503 email_delivery_failed` en registro y a log operativo + respuesta genérica en forgot/resend.
- Plantillas de correo en español, HTML + texto plano:
  - asunto de verificación: “Tu código de verificación de Levertools”;
  - asunto de recuperación: “Código para restablecer tu contraseña”;
  - mostrar código, expiración, finalidad y aviso “Si no solicitaste esto, ignora este correo”;
  - no incluir enlaces con tokens ni datos sensibles;
  - no registrar el código en logs.

## Implementación realizada (2026-12-24)

- `src/db/auth-codes-schema.ts`, `src/db/brand-levertools-schema.ts` y registro de migraciones `015_auth_codes` y `016_brand_levertools` en `src/db/migrate.ts`.
- `src/auth/codes.ts`: generación CSPRNG, HMAC-SHA256, emisión transaccional, verificación con bloqueo de fila, intentos, expiración, cooldown y consumo de códigos.
- `src/auth/routes.ts`: registro sin sesión, `verify-email`, `verify-email/resend`, login bloqueado para no verificados, forgot/reset por código y auditoría sin códigos.
- `src/mail.ts` y `src/emails/auth-codes.ts`: adaptador Resend (`resend@6.51.2`), transporte `smtp`, `disabled` y plantillas HTML/texto en español. `createApp` admite mailer inyectado para tests.
- `src/config.ts`: `MAIL_TRANSPORT`, `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_REPLY_TO`; en producción se exige transporte `resend` configurado.
- `src/security/rate-limit.ts`: `verifyEmail`, `resendVerification`, `resetPassword` y `emailSendIp`; `src/security/csrf.ts`: exclusión de `verify-email` y `verify-email/resend`.
- `src/openapi.ts`: rutas y descripciones nuevas.
- `package.json`/`package-lock.json`: dependencia `resend@6.51.2`; `.env` y `.env.docker` locales actualizados con `MAIL_TRANSPORT=resend`, `RESEND_API_KEY` y `MAIL_FROM=no-reply@levertools.com` (secretos fuera del repo).
- Branding: correcciones `levartools` → `levertools` en backend, docs y referencias de frontend; migración `016_brand_levertools` renombra el usuario/workspace demo existente y textos `Levartools` en datos demo. El TXT de verificación de dominio pasa a `_levertools` manteniendo lectura compatible del antiguo `_levartools` para dominios ya verificados.
- Frontend (`../Front`): implementado `/verify-email` (código de 6 dígitos, reenvío con cooldown 60 s), redirección login `403 email_not_verified`, `forgot-password` → `/reset-password` con email + código + nueva contraseña, sin `?token=` ni tokens/códigos en storage o URL. Documentación de pantallas/flujo actualizada (`docs/design/flows/auth.md`, `auth-login.md`, `auth-register.md`, `auth-verify-email.md`, `auth-forgot-password.md`, `auth-reset-password.md`).

## Pruebas y criterios de aceptación

- [x] Registro crea usuario/workspace sin sesión, con `email_verified_at` nulo, y envía un código de 6 dígitos por el mailer (fake en tests).
- [x] Registro con fallo de envío revierte la creación y devuelve `503 email_delivery_failed`.
- [x] `verify-email` con código correcto marca verificado, consume el código y devuelve `AuthResponse` + cookie + CSRF.
- [x] Código incorrecto incrementa intentos; expirado, consumido y max attempts fallan con `400 invalid_verification_code`.
- [x] Reenvío invalida el código anterior, respeta cooldown y responde `202` genérico para email existente/inexistente.
- [x] Login de usuario no verificado con contraseña correcta devuelve `403 email_not_verified` sin cookie; con contraseña incorrecta devuelve `401 invalid_credentials`.
- [x] `forgot-password` responde `202` genérico; solo envía código si el usuario existe.
- [x] `reset-password` correcto actualiza contraseña, revoca todas las sesiones, consume código y devuelve `204`; código incorrecto/expirado/usado devuelve `400 invalid_reset_code`.
- [x] Un código de verificación no sirve para reset y viceversa.
- [x] Rate limits, respuestas genéricas y ausencia de códigos en respuestas verificados en tests de integración; códigos nunca se registran en logs.
- [x] Migración `015_auth_codes` aplicada con backfill de usuarios existentes y login demo operativo; migración `016_brand_levertools` aplicada.
- [x] `npm run typecheck`, `npm run lint`, `npm test` (23 tests) y `npm run build` en verde.
- [x] Frontend adaptado al nuevo contrato de registro/verificación/reset (`typecheck`, `build` e `impeccable detect` sin hallazgos).

## Riesgos y notas de despliegue

- **Breaking change de contrato**: el frontend actual espera `AuthResponse` en registro y `?token=` en reset; no desplegar backend nuevo sin actualizar frontend o mantener compatibilidad temporal explícita.
- **Credenciales de integración**: `RESEND_API_KEY` debe ir en el gestor de secretos/entorno de producción y rotarse; nunca en repo ni logs.
- **Entregabilidad**: sin dominio verificado en Resend los correos de auth no llegarán; validar SPF/DKIM/DMARC antes de habilitar el flujo.
- **Rollback**: la migración es aditiva; conservar `password_reset_tokens` hasta estabilizar el flujo permite rollback de código sin pérdida de esquema. El flujo de enlace antiguo no debe seguir aceptándose si el nuevo está activo, salvo compatibilidad temporal documentada.
- **Privacidad**: el correo contiene código de un solo uso; limitar retención de `auth_codes` y no incluir PII en logs de correo.
