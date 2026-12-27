# Settings, sesiones y dashboard

## Settings

### Obtener

`GET /api/settings` devuelve `SettingsData` completo. Requiere sesión; el workspace se deriva de ella.

### Perfil

`PATCH /api/settings/profile` con `{ name, email }`.

- `name`: 1–120, requerido.
- `email`: válido y único; cambiarlo requiere reautenticación y verificación por correo.
- El contrato actual no envía contraseña; el backend debe rechazar cambio de email sin reautenticación (`409 reauth_required`) hasta que el frontend añada el flujo.
- Respuesta: `SettingsData` actualizado.
- Auditar cambios de perfil; notificar cambio de email.

### Workspace

`PATCH /api/settings/workspace` con `{ name, slug, plan, timezone, language }`.

- `name`: 1–120.
- `slug`: único global, 3–63, kebab-case; reservado si colisiona con rutas.
- `plan`: solo lectura; ignorar el valor del cliente o `422` si intenta cambiarlo.
- `timezone`: IANA válida.
- `language`: `es` o `en` inicialmente.
- Solo owner/admin; member solo lectura.
- Cambiar slug puede invalidar URLs internas; no cambia la URL pública de funnels ya publicados salvo decisión explícita.

### Notificaciones

`PATCH /api/settings/notifications` con `{ publications, errors, weeklyDigest }`.

- Booleanos; guardar por usuario/workspace según preferencia.
- `weeklyDigest` requiere job programado; si no existe, guardar preferencia y no prometer envío.
- Respuesta: `SettingsData`.

### Seguridad

Requisitos backend (aunque el frontend actual sea mock):

- `POST /api/auth/change-password` con `{ currentPassword, newPassword }`; mínimo 12; revoca otras sesiones; audita.
- `GET /api/auth/sessions` o `settings.sessions`; solo metadatos, nunca token.
- `DELETE /api/auth/sessions/:id`; no permitir revocar la sesión actual por esta ruta.
- `DELETE /api/auth/sessions`; “cerrar otras sesiones”.
- `POST /api/auth/logout`; revoca actual.
- MFA fase 2 (TOTP/WebAuthn); el placeholder del frontend no debe simular seguridad real.
- Mostrar solo sesiones propias; `current` calculado por `session.id`.

### Billing

- Fuera de alcance MVP. `plan` se muestra, pero no hay cobros, facturas ni portal.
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
| Editar workspace | ✓ | ✓ | ✗ |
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

- [ ] GET settings devuelve perfil, workspace, notificaciones y sesiones.
- [ ] PATCH devuelve el objeto completo y persiste.
- [ ] Member no puede editar workspace/plan.
- [ ] Cambiar contraseña revoca otras sesiones.
- [ ] No se puede revocar una sesión de otro usuario.
- [ ] Dashboard responde con ceros/empty sin datos.
- [ ] Top funnels no incluye recursos de otro workspace.
- [ ] Actividad reciente no filtra secretos ni PII.
