# Settings

- **Ruta**: `/settings` (redirige a `/settings/profile`; `/settings/:tab` con `profile`, `notifications`, `billing`, `security`)
- **Objetivo**: administrar perfil, notificaciones, plan y seguridad.
- **Prioridad**: media.

## Layout

- PageHeader: "Settings" con descripción "Administra tu perfil, notificaciones, plan y seguridad.".
- Tabs: Perfil, Notificaciones, Billing, Seguridad (la pestaña **Workspace fue eliminada**; `/settings/workspace` redirige a Perfil).
- Contenido `max-width: 760px`.
- Móvil: tabs scrollables, formulario en 1 columna.

## Tabs

### Perfil

- **Nombre**: campo editable + botón "Guardar nombre" (deshabilitado si no cambia o está vacío).
- **Correo electrónico** (actualizado 2026-01-02): el correo actual se muestra en modo lectura. Para cambiarlo hay que superar dos pasos:
  1. **Verificar correo actual**: botón "Cambiar correo" → `POST /api/settings/email/request-code` envía un código OTP de 6 dígitos al correo registrado actual (se muestra enmascarado: `a*****@dominio`). Panel con campo "Código de verificación" (6 dígitos, mono, `inputMode=numeric`, `autocomplete=one-time-code`), botón "Verificar código", "Reenviar código" con cuenta atrás de 60 s y "Cancelar".
  2. **Nuevo correo**: tras verificar el código, la API devuelve un `changeToken` de un solo uso (15 min) y aparece el campo "Nuevo correo electrónico" + "Guardar nuevo correo" / "Cancelar". `PATCH /api/settings/email` con `{ email, token }`.
  - Errores: código inválido/caducado, token expirado, correo igual al actual, correo ya en uso; mensajes en español junto al bloque. Al guardar: feedback "Correo actualizado." y refresco de la sesión.
  - El código nunca se envía al correo nuevo.

### Notificaciones

- Toggles: publicaciones, errores, resumen semanal.
- Botón "Guardar cambios".

### Billing (actualizado 2026-01-02)

- Sin cobros ni precios por ahora: Levertools es **Gratis** (`Free`).
- Muestra "Plan actual" → **Gratis** + badge "Gratis" y la nota "Free · Sin cobros, facturas ni métodos de pago por ahora.".
- Sin importe mensual, sin fecha de facturación y sin botón "Gestionar plan".

### Seguridad

- **Cambiar contraseña**: formulario con tres campos obligatorios — "Contraseña actual", "Nueva contraseña" (mínimo 12) y "Repite la nueva contraseña". El botón "Actualizar contraseña" se habilita solo cuando los tres tienen valor; valida que la nueva sea distinta de la actual y que ambas coincidan. Llama a `POST /api/auth/change-password`; éxito "Contraseña actualizada." (revoca otras sesiones).
- **Sesiones activas**: actual + anteriores; "Cerrar" por sesión y "Cerrar otras sesiones".

## Estados

- **loading** (skeleton).
- **saving** (botones con spinner).
- **success** (mensaje `role="status"`).
- **error** (mensaje `role="alert"`, datos conservados).
- **cooldown** de reenvío de código.

## Datos

- `GET /api/settings` → `{ profile, workspace (solo lectura), notifications, sessions }`.
- Usuario owner; workspace Levertools (no editable).

## Copy

- Título: "Settings".
- Guardar nombre: "Guardar nombre".
- Correo: "Cambiar correo", "Verificar código", "Reenviar código", "Guardar nuevo correo".
- Billing: "Gratis", "Free · Sin cobros, facturas ni métodos de pago por ahora.".
- Seguridad: "Contraseña actual", "Nueva contraseña", "Repite la nueva contraseña", "Actualizar contraseña".

## Accesibilidad

- Tabs con `aria-current="page"` y navegables por teclado.
- Labels visibles; errores junto al campo; mensajes `role="status"`/`role="alert"`.
- Input OTP mono con `autocomplete="one-time-code"`.
- Cuenta atrás de reenvío anunciada en el texto del botón.

## Criterios de aceptación

- [x] Cambiar de tab actualiza la URL; Workspace ya no existe y redirige a Perfil.
- [x] El correo solo se puede cambiar tras verificar un código enviado al correo actual.
- [x] El nombre se guarda por separado sin tocar el correo.
- [x] Billing muestra únicamente Gratis/Free, sin precios ni cobros.
- [x] Cambiar contraseña exige contraseña actual + nueva dos veces.
