# Autenticación, sesiones y multitenancy

## Objetivo

Probar identidad y decidir acceso por recurso y workspace. La autenticación no autoriza; la autorización se evalúa en cada operación.

## Sesión

### Mecanismo

- Sesión opaca server-side en PostgreSQL; no JWT de navegador.
- Token de 256 bits generado con `crypto.randomBytes(32)`, codificado base64url.
- Se guarda solo `sha256(token)` en `sessions.token_hash`; nunca el token en claro.
- Cookie `__Host-lt_session` (producción): `HttpOnly; Secure; SameSite=Lax; Path=/;` sin `Domain`.
- Desarrollo local por HTTP: `lt_session` sin `__Host-`/`Secure`, nunca en producción.
- Expiración absoluta 7 días; inactividad 30 minutos; se renueva `last_used_at` con throttle (por ejemplo, una vez por minuto).
- Rotar ID de sesión al iniciar sesión, completar MFA y cambiar contraseña.
- Logout revoca en servidor y borra cookie; logout global revoca todas.

### Flujo

1. Validar body con Zod y rate limit por IP y email normalizado.
2. Buscar usuario; si no existe, ejecutar una verificación Argon2 dummy para reducir diferencias de tiempo.
3. Verificar Argon2id (`m=19456 KiB`, `t=2`, `p=1` mínimo; tunear con hardware).
4. Si MFA está activo, emitir challenge corto, no sesión completa.
5. Crear sesión, rotar ID, set-cookie y devolver `{ user, workspace }`.
6. Auditar login éxito/fallo sin credenciales.

### Password

- Mínimo 12 caracteres, máximo 1.024 bytes; rechazar null bytes.
- No imponer composición críptica; bloquear contraseñas comprometidas si hay servicio disponible.
- Rehash en login si cambian parámetros.
- Reset (flujo actual, legacy): token aleatorio 32 bytes, guardar hash, un solo uso, expiración 30–60 min, invalidar al cambiar contraseña.
- Respuesta de forgot-password siempre `202` genérica.
- Cambio de contraseña requiere contraseña actual y revoca otras sesiones.

### Verificación de correo y recuperación con OTP (implementado 2026-12-24)

> Estado: implementado en backend/BD según [`11-auth-email-codes.md`](11-auth-email-codes.md); sustituye el registro con sesión inmediata y el reset por enlace. El frontend debe adaptarse al nuevo contrato.

- **Registro**: `POST /api/auth/register` crea usuario/workspace con `email_verified_at = null`, envía un código OTP de 6 dígitos por Resend y responde `202 verification_required` sin cookie ni sesión. Si el envío falla, se revierte la creación.
- **Verificación**: `POST /api/auth/verify-email` con `{email, code}` valida el OTP, marca `email_verified_at`, consume el código y crea la sesión con el flujo actual de cookie/CSRF (`AuthResponse`). `POST /api/auth/verify-email/resend` reenvía con respuesta `202` genérica.
- **Login**: con contraseña correcta y `email_verified_at` nulo responde `403 email_not_verified` sin sesión; contraseña incorrecta sigue siendo `401 invalid_credentials`.
- **Recuperación**: `POST /api/auth/forgot-password` responde siempre `202` y envía un código de 6 dígitos si el usuario existe; `POST /api/auth/reset-password` recibe `{email, code, password}`, valida el OTP, actualiza la contraseña, consume códigos y revoca todas las sesiones del usuario.
- **OTP**: 6 dígitos CSPRNG, HMAC-SHA256 con secreto del servidor (nunca en claro), propósito `email_verification` o `password_reset`, expiración 10/15 min, máximo 5 intentos, reenvío mínimo 60 s y un solo código activo por usuario/propósito (`auth_codes`).
- **Respuestas**: errores genéricos y timing similar para emails inexistentes; no revelar si el correo existe en forgot/resend/errores de código.
- **CSRF**: excluir `verify-email` y `verify-email/resend` de CSRF como rutas públicas de auth; el resto de mutaciones con cookie sigue protegido.
- **Auditoría**: registrar envío/verificación/fallo de códigos y reset sin incluir códigos, hashes ni secretos.
- **Base de datos**: migración `015_auth_codes` (tabla `auth_codes`, backfill de usuarios existentes como verificados); ver `../architecture/03-data-model.md`.
- **Frontend**: requiere pantalla de verificación tras registro, reenvío de código, manejo de `403 email_not_verified` en login y reset con email + código + nueva contraseña; el flujo `?token=` queda obsoleto.

### CSRF

- Cookie-auth mutaciones (`POST`, `PUT`, `PATCH`, `DELETE`) requieren token CSRF.
- Estrategia: double-submit firmado o synchronizer token; usar `csrf-csrf` con secreto separado.
- Entregar token al frontend en login/register o `GET /auth/csrf`; el frontend lo guarda en memoria y envía `X-CSRF-Token`.
- Verificar `Origin`/`Sec-Fetch-Site` como defensa en profundidad.
- Excluir solo webhooks verificados por firma y métodos seguros.
- `SameSite` no sustituye CSRF.

### MFA (fase 2)

- TOTP con `otplib` 13.6.0 o WebAuthn con `@simplewebauthn/server` 14.2.0; no implementar criptografía propia.
- Recovery codes hash (Argon2id), un solo uso.
- Rate limit estricto en verificación y recovery.
- Sensitive actions requieren reautenticación reciente.

## Autorización

### Roles

| Rol | Alcance |
| --- | --- |
| `owner` | Todo el workspace, miembros, plan (futuro), borrado de workspace, dominios, integraciones, funnels |
| `admin` | Funnels, dominios, integraciones, settings de workspace; no owner transfer, billing ni borrado de workspace |
| `member` | Crear/editar funnels; lectura de dominios/integraciones/settings; sin gestión de miembros/dominios/integraciones |

Permisos por recurso (MVP propuesto; confirmar con producto antes de implementar):

| Acción | owner | admin | member |
| --- | --- | --- | --- |
| funnel:read | ✓ | ✓ | ✓ |
| funnel:create/update | ✓ | ✓ | ✓ |
| funnel:delete/publish | ✓ | ✓ | ✗ |
| domain:read | ✓ | ✓ | ✓ |
| domain:manage/verify/primary | ✓ | ✓ | ✗ |
| integration:read | ✓ | ✓ | ✓ |
| integration:connect/disconnect | ✓ | ✓ | ✗ |
| settings:profile | propio | propio | propio |
| settings:workspace | ✓ | ✓ | solo lectura |
| settings:notifications | propio | propio | propio |
| member:manage | ✓ | ✓ | ✗ |
| workspace:delete | ✓ | ✗ | ✗ |

Si producto decide que `member` puede publicar o borrar, cambiar la matriz y tests, no el código disperso.

### Contexto de tenant

```ts
interface TenantContext {
  workspaceId: string; // derivado de sesión + membership
  userId: string;
  role: "owner" | "admin" | "member";
  requestId: string;
}
```

- Se deriva de la cookie de sesión y de `memberships`; nunca de `body.workspaceId`, `?workspaceId` o header no verificado.
- Si se soporta cambio de workspace, endpoint dedicado que valida membership y rota/actualiza la sesión.
- Jobs y webhooks llevan `workspaceId` y se revalidan contra la base; no confiar en el payload.
- Cache keys incluyen workspace y versión de política.

### Autorización por objeto

- Toda query de recurso incluye `workspace_id`; además se comprueba ownership/role.
- Rutas anidadas (`/funnels/:funnelId/steps/:stepId`) verifican que el hijo pertenece al padre y al workspace.
- Batch/export/download verifican todos los IDs; fallar completo, no devolver parcialmente datos ajenos.
- Devolver `404` en lugar de `403` cuando revelar existencia sea sensible; mantener consistencia.
- RLS de PostgreSQL como defensa en profundidad, no sustituto del chequeo de aplicación.

## Matriz de amenazas de acceso

| Amenaza | Control |
| --- | --- |
| IDOR/BOLA | Query con workspace + ownership; tests de dos tenants |
| Escalada vertical | Permisos centralizados; no confiar en roles del cliente |
| Session fixation | Rotar ID en login/MFA/cambio de contraseña |
| Session theft | Cookie HttpOnly/Secure, rotación, revocación, detección de reuse |
| CSRF | Token + Origin + SameSite |
| Enumeración | Mensajes genéricos, tiempos similares, rate limit |
| Cross-tenant cache | Claves con workspace y versión |
| Job con tenant falso | Revalidar membership/tenant en ejecución |

## Requisitos de pruebas

- Login válido/ inválido/ desconocido/ rate-limited.
- Cookie flags, expiración, revocación, logout, refresh.
- CSRF missing/invalid/valid.
- Matriz rol × acción × ownership × tenant.
- Dos tenants para read/update/delete/list/export.
- Job/webhook con `workspaceId` manipulado.
- RLS con tenant no seteado/incorrecto y rol owner.
- Reset token reusable/expirado; cambio de contraseña revoca sesiones.
- OTP (implementado): registro sin sesión, código correcto/incorrecto/expirado/consumido, max intentos, reenvío que invalida el anterior, login bloqueado sin verificar, reset por código que revoca sesiones, respuestas genéricas/rate limits y ausencia de códigos en logs.

## Cambios de frontend necesarios

- Reemplazar `sessionStorage` mock por `GET /auth/me`.
- Añadir `POST /auth/logout`.
- Guardar CSRF en memoria y enviar `X-CSRF-Token`.
- Añadir flujo de forgot/reset password y cambio de contraseña.
- Añadir gestión de sesiones (listar/revocar).
- Enviar cookies en cross-origin (`credentials: "include"`) solo si el despliegue no es same-origin.
- **Frontend OTP/Resend (implementado)**: `/verify-email` con código de 6 dígitos y reenvío con cooldown; login redirige a verificación ante `403 email_not_verified`; `/forgot-password` y `/reset-password` usan email + código + nueva contraseña y retiraron el enlace `?token=`; estado de navegación sin tokens en URL/storage.

## Referencias

- OWASP Authentication Cheat Sheet.
- OWASP Session Management Cheat Sheet.
- OWASP CSRF Prevention Cheat Sheet.
- `authentication-session-security`, `authorization-access-control`, `saas-multitenancy-isolation`.
