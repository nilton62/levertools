# Settings, sesiones y dashboard

## Settings

### Obtener

`GET /api/settings` devuelve `SettingsData` completo. Requiere sesión; el workspace se deriva de ella.

### Perfil

`PATCH /api/settings/profile` con `{ name }` (estricto: ya no acepta `email`).

- `name`: 1–120, requerido.
- Respuesta: `SettingsData` actualizado.
- Auditoría: `settings.profile_updated`.
- El cambio de correo tiene su propio flujo verificado (ver abajo).

### Cambio de correo (actualizado 2026-01-02)

Regla de producto: **primero se valida el correo actual con un código enviado a la cuenta registrada; solo después se permite ingresar el nuevo correo.**

1. `POST /api/settings/email/request-code` `[AUTH]`
   - Envía un código OTP de 6 dígitos **al correo actual** del usuario (plantilla `emailChangeCodeEmail`, asunto "Código para cambiar tu correo en Levertools"), nunca al correo nuevo.
   - Propósito `email_change` en `auth_codes` (HMAC, 10 minutos, máximo 5 intentos, un solo código activo).
   - Cooldown de reenvío de 60 s; si se solicita antes: `429 code_cooldown` con segundos restantes. Rate limit de envío por IP (`emailSendIp`).
   - `202 { status: "code_sent", sentTo: "<correo actual enmascarado>", expiresInSeconds: 600, resendAfterSeconds: 60 }`.
   - Si falla el envío: se borra el código y responde `503 email_delivery_failed`/`email_not_configured`.
   - Auditoría: `settings.email_change_code_sent`.
2. `POST /api/settings/email/verify-code` `[AUTH]` con `{ code }`
   - Verifica el código de 6 dígitos contra `email_change`. Incorrecto/caducado: `400 invalid_email_change_code` (cuenta intento, auditoría `settings.email_change_verification_failed`).
   - Si es correcto, consume el código y emite un **token de cambio de un solo uso** (32 bytes aleatorios en hex, 64 caracteres) guardado como HMAC con propósito `email_change_verified` (15 minutos, un solo intento).
   - `200 { changeToken, expiresInSeconds: 900 }`. Auditoría: `settings.email_change_code_verified`.
3. `PATCH /api/settings/email` `[AUTH]` con `{ email, token }`
   - Requiere el `changeToken` emitido tras verificar el código; sin él o caducado/reutilizado: `400 email_change_token_invalid`.
   - `email` válido, normalizado a minúsculas; si es igual al actual: `422 validation_failed`; si ya pertenece a otra cuenta: `409 email_taken`.
   - En transacción consume el token, actualiza `users.email` (conserva `email_verified_at`), consume códigos `email_change` activos y audita `settings.email_changed` con `{ previousEmail, newEmail }`.
   - `200 SettingsData` con el nuevo correo. La sesión actual sigue activa y `/api/auth/me` refleja el nuevo correo; el login pasa a hacerse con el nuevo email y la misma contraseña.
- **Base de datos**: migración `017_email_change` amplía el `CHECK` de `auth_codes.purpose` a `email_verification`, `password_reset`, `email_change` y `email_change_verified`.
- **Frontend**: en Settings → Perfil el correo actual es de solo lectura; botón "Cambiar correo" → campo de código + reenviar (con cooldown) + cancelar → tras verificar, campo "Nuevo correo electrónico" + guardar/cancelar.

### Workspace (actualizado 2026-01-02)

- **La edición de workspace se eliminó de Settings** (pestaña y endpoint `PATCH /api/settings/workspace` retirados; `PATCH` responde `404`).
- `GET /api/settings` sigue devolviendo `workspace` como datos derivados de la sesión (`name`, `slug`, `plan`, `timezone`, `language`) pero es **solo lectura** desde la app.

### Notificaciones

`PATCH /api/settings/notifications` con `{ publications, errors, weeklyDigest }`.

- Booleanos; guardar por usuario/workspace según preferencia.
- `weeklyDigest` requiere job programado; si no existe, guardar preferencia y no prometer envío.
- Respuesta: `SettingsData`.

### Seguridad

Requisitos backend:

- `POST /api/auth/change-password` con `{ currentPassword, newPassword }`; mínimo 12; revoca otras sesiones; audita.
  - El frontend exige **contraseña actual + nueva contraseña + repetición** (`confirmPassword`) antes de llamar al endpoint; valida mínimo 12, que la nueva sea distinta de la actual y que ambas coincidan. El backend sigue validando `currentPassword` con Argon2 y rechaza con `422 "La contraseña actual no es correcta"`.
- `GET /api/auth/sessions` o `settings.sessions`; solo metadatos, nunca token.
- `DELETE /api/auth/sessions/:id`; no permitir revocar la sesión actual por esta ruta.
- `DELETE /api/auth/sessions`; “cerrar otras sesiones”.
- `POST /api/auth/logout`; revoca actual.
- MFA fase 2 (TOTP/WebAuthn); el placeholder del frontend no debe simular seguridad real.
- Mostrar solo sesiones propias; `current` calculado por `session.id`.

### Billing (actualizado 2026-01-02)

- **Por ahora no hay cobros ni precios: Levertools es gratis (`Gratis` / `Free`).**
- La pestaña Billing solo muestra el plan actual `Gratis` con la nota "Free · Sin cobros, facturas ni métodos de pago por ahora". Sin importe, sin fecha de facturación y sin botón de gestionar plan.
- No implementar endpoints de billing sin requisitos de producto y PCI.
- `revenueCents` del dashboard se devuelve 0 hasta que exista billing.

### Borrado de workspace

- Fase 2. Requiere owner, reautenticación, confirmación con slug y periodo de gracia.
- Soft delete, revocación de sesiones, despublicar funnels, exportar datos si se solicita.
- No permitir borrar si es el único workspace del usuario sin flujo de cuenta.

## Dashboard

`GET /api/dashboard`:

```ts
{
  kpis: { visitors, conversions, funnels, revenueCents },
  topFunnels: [{ id, name, conversions }],
  activity: [{ id, message, at, type }]
}
```

### KPIs

- `visitors`: suma de visitas agregadas del workspace en el periodo (por defecto últimos 30 días).
- `conversions`: leads/conversiones registradas.
- `funnels`: funnels no eliminados; decidir si incluye archivados (por defecto no).
- `revenueCents`: 0 hasta billing; no usar datos mock en producción.
- Devolver números enteros; no strings.

### Top funnels

- Máximo 5, ordenados por conversiones descendente.
- Solo funnels visibles para el usuario (`member` puede ver todos del workspace en MVP).
- Si no hay funnels, array vacío; el frontend muestra empty state.

### Actividad

- Máximo 20 eventos recientes del workspace.
- Tipos: `publish`, `edit`, `lead`.
- Mensajes en español generados en servidor; no incluir PII innecesaria.
- Fuente: `audit_events`/`activity_events`; no recalcular desde logs.

### Rendimiento

- Una query agregada o vistas materializadas; evitar N+1.
- Cache breve (30–60 s) por workspace si el coste lo justifica; invalidar en publish/lead.
- Si no hay datos, responder 200 con ceros/arrays vacíos, no 404.

## Permisos de settings/dashboard

| Recurso | owner | admin | member |
| --- | --- | --- | --- |
| Leer settings | ✓ | ✓ | ✓ (sin datos sensibles) |
| Editar perfil propio | ✓ | ✓ | ✓ |
| Editar workspace | — (eliminado; solo lectura) | — | — |
| Editar notificaciones | ✓ | ✓ | ✓ |
| Gestionar sesiones | propias | propias | propias |
| Cambiar contraseña | ✓ | ✓ | ✓ |
| Billing | ✓ (futuro) | ✗ | ✗ |
| Borrar workspace | ✓ (futuro) | ✗ | ✗ |

## Cambios de frontend necesarios

- Sustituir `sessionStorage` mock por `GET /auth/me`.
- Añadir logout real.
- Añadir CSRF token.
- Añadir forgot/reset/change password.
- Añadir revocación de sesiones.
- Consumir `dnsRecords` en vez de hardcodear DNS.
- Añadir flujo OAuth start/callback.
- No asumir que `revenueCents` es 248000; usar el valor real (0 hasta billing).

## Criterios de aceptación

- [x] GET settings devuelve perfil, workspace, notificaciones y sesiones.
- [x] PATCH devuelve el objeto completo y persiste.
- [x] Edición de workspace eliminada (pestaña y `PATCH /api/settings/workspace` → 404).
- [x] Cambiar correo exige código OTP enviado al correo actual y token de un solo uso antes de aceptar el nuevo correo.
- [x] Cambiar contraseña exige contraseña actual + nueva dos veces en la UI y revoca otras sesiones.
- [x] Billing muestra únicamente plan Gratis/Free sin precios ni cobros.
- [ ] No se puede revocar una sesión de otro usuario.
- [ ] Dashboard responde con ceros/empty sin datos.
- [ ] Top funnels no incluye recursos de otro workspace.
- [ ] Actividad reciente no filtra secretos ni PII.
