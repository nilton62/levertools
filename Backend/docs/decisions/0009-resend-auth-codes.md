# ADR 0009 — Resend y códigos OTP para verificación de correo y recuperación de contraseña

- **Estado**: aceptado e implementado en backend/PostgreSQL y frontend el 2026-12-24.
- **Fecha**: 2026-12-24
- **Área**: auth / email / base de datos / seguridad
- **Relacionado**: `requirements/03-auth-tenancy.md`, `requirements/04-security.md`, `requirements/11-auth-email-codes.md`, `architecture/03-data-model.md`.

## Contexto

El backend actual registra al usuario y crea una sesión inmediatamente; la recuperación de contraseña genera un token de 32 bytes y envía un enlace con `?token=` usando un `Mailer` SMTP opcional (`nodemailer`). El producto requiere:

1. verificar el correo del usuario al registrarse mediante un código enviado por correo;
2. recuperar la contraseña de la misma forma, sin depender de enlaces con tokens;
3. usar Resend como proveedor de correo transaccional.

## Decisión

1. **Proveedor de correo**: usar el SDK oficial de Resend (`resend`) como transporte de producción para correos de autenticación. Mantener la abstracción `Mailer` y un transporte SMTP/disabled para desarrollo/tests. Configurar `MAIL_TRANSPORT`, `RESEND_API_KEY`, `MAIL_FROM` y opcionalmente `MAIL_REPLY_TO`; producción falla al arrancar si falta la configuración de correo.
2. **OTP de 6 dígitos**: emitir códigos numéricos CSPRNG con finalidad (`email_verification` o `password_reset`), expiración de 10/15 minutos, máximo 5 intentos, reenvío mínimo de 60 segundos y un solo código activo por usuario y finalidad.
3. **Almacenamiento**: nueva tabla `auth_codes` (migración `015_auth_codes`) con `code_hash` HMAC-SHA256, expiración, consumo, intentos, `max_attempts`, `provider_message_id` e índice único parcial de código activo. `users.email_verified_at` sigue siendo la marca de verificación. Backfill de usuarios existentes como verificados.
4. **Registro sin sesión**: `POST /api/auth/register` crea usuario/workspace sin verificar y responde `202 verification_required`; la sesión se crea únicamente tras `POST /api/auth/verify-email`. Si Resend falla, se revierte la creación.
5. **Recuperación por código**: `forgot-password` envía un código (respuesta `202` genérica) y `reset-password` recibe `{email,code,password}`; el éxito actualiza contraseña, consume códigos y revoca todas las sesiones.
6. **Anti-enumeración y abuso**: respuestas genéricas, trabajo dummy para emails inexistentes, comparación en tiempo constante, transacciones con bloqueo de fila, rate limits por IP/cuenta y auditoría sin códigos.
7. **Contrato y frontend**: el cambio es breaking para el frontend actual (registro deja de devolver sesión y reset deja de usar token). Se implementará/desplegará backend y frontend de forma coordinada; el detalle está en `requirements/11-auth-email-codes.md`.

## Implementación

- Migraciones `015_auth_codes` y `016_brand_levertools`; SDK `resend@6.51.2`; módulo `src/auth/codes.ts`; plantillas en `src/emails/auth-codes.ts`; endpoints `/api/auth/verify-email` y `/api/auth/verify-email/resend`; reset por `{email,code,password}`; rate limits y CSRF actualizados; tests de integración con mailer fake (23 tests en verde).
- Variables locales `.env`/`.env.docker` con `MAIL_TRANSPORT=resend`, `RESEND_API_KEY` y `MAIL_FROM=no-reply@levertools.com`; `.env.docker.example` actualizado con placeholders. Dominio `levertools.com` verificado en Resend.

## Alternativas consideradas

- **Mantener enlaces con token**: descartado porque el requisito pide código de verificación y recuperación de la misma forma.
- **Llamar a Resend directamente con `fetch`**: viable, pero el SDK oficial reduce manejo de errores/tipos y es la integración esperada; el paquete queda fijado por lockfile.
- **Guardar códigos en `users` o en `password_reset_tokens`**: descartado; se necesita una tabla con finalidad, intentos, consumo y auditoría operativa por código.
- **6 dígitos vs token largo**: se acepta la menor entropía del OTP compensada con HMAC con secreto, 5 intentos, expiración corta, rate limits distribuidos y bloqueo de fila. Nunca se guarda el código en claro.
- **Eliminar SMTP/nodemailer**: descartado en esta fase; se conserva como fallback de desarrollo para no depender de Resend en local/tests.

## Consecuencias

### Positivas

- Cumple verificación de correo en registro y recuperación por código.
- Proveedor transaccional gestionado (Resend) con trazabilidad por `provider_message_id`.
- Códigos de un solo uso, con expiración, intentos limitados y sin almacenamiento en claro.
- El nuevo flujo reutiliza la sesión opaca, cookies y CSRF existentes.

### Negativas / riesgos

- **Breaking change coordinado**: backend y frontend se actualizaron el mismo día; el contrato anterior de register/reset quedó reemplazado por OTP (`/verify-email`, reset con email + código).
- **Dependencia de Resend**: caída, falta de dominio verificado o API key inválida bloquea registro/recuperación; se maneja con error controlado y logs operativos.
- **Entregabilidad**: requiere configurar SPF/DKIM/DMARC del dominio remitente en Resend antes de producción.
- **Fuerza bruta de OTP**: un código de 6 dígitos exige mantener max attempts, rate limits y transacciones; no debe relajarse sin revisión de seguridad.
- **Migración**: `password_reset_tokens` queda legacy; no se elimina en la misma migración para permitir rollback.

## Disparadores de revisión

- Resend cambia su API/SDK o se necesita webhook de rebotes/quejas.
- Se requiere MFA o recuperación sin email (soporte).
- Aumento de abuso de correo/OTP que exija CAPTCHA o proveedor alternativo.
- Se decide migrar a colas/outbox para desacoplar el envío de correos del request HTTP.
