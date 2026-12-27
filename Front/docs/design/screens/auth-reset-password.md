# Reset password

- **Ruta**: `/reset-password`
- **Objetivo**: restablecer la contraseña con el email, el código OTP de 6 dígitos y una contraseña nueva.
- **Prioridad**: alta.

## Layout

- `AuthShell` con formulario a `max-w-[420px]`.
- Campos apilados con separación de 16 px; ayuda en texto muted de 12 px.
- Código en JetBrains Mono centrado con tracking amplio; CTA primaria oro a ancho completo.

## Campos

- Email (prellenado desde `/forgot-password`; editable si se perdió el estado).
- Código de recuperación (6 dígitos, `inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength=6`).
- Contraseña nueva (mínimo 12 caracteres, `autoComplete="new-password"`).
- Confirmar contraseña.

## Acciones

- Principal: "Actualizar contraseña" -> `POST /api/auth/reset-password` con `{email, code, password}`.
- Secundaria: "Reenviar código" -> `POST /api/auth/forgot-password` (cooldown 60 s).
- Footer: "Volver a iniciar sesión" -> `/login`.
- En éxito: mensaje de confirmación y botón "Iniciar sesión".

## Estados

- **default**: email prellenado, código y contraseñas vacíos.
- **loading**: botón con spinner y bloqueo de doble envío.
- **error**: `400 invalid_reset_code` / `422` / `429` con mensaje en español y `role="alert"`; se conservan los datos.
- **success**: `204`, mensaje "Contraseña actualizada. Ya puedes iniciar sesión."; las sesiones anteriores fueron revocadas por el backend.
- **resend success/cooldown**: mensaje genérico y contador visible.

## Copy

- Título: "Nueva contraseña".
- Subtítulo: "Introduce el código que enviamos a tu correo y elige una contraseña segura."
- Ayuda del código: "Revisa tu correo; el código vence en 15 minutos."
- Error de coincidencia: "Las contraseñas no coinciden".
- Error genérico: "No pudimos actualizar la contraseña. Intenta de nuevo."

## Seguridad y accesibilidad

- No se acepta `?token=` en la URL; el flujo anterior de enlace fue reemplazado por OTP.
- El código y las contraseñas nunca se guardan en storage ni se registran en logs.
- Tras el reset el backend revoca todas las sesiones; la UI vuelve a pedir login.
- Labels visibles, `aria-invalid`/`aria-describedby`, foco visible, errores anunciados, Enter envía el formulario.

## Criterios de aceptación

- [ ] Reset con email/código/contraseña válidos muestra confirmación y permite iniciar sesión con la nueva contraseña.
- [ ] Código incorrecto/expirado/consumido muestra error y conserva los campos.
- [ ] Reenviar código respeta cooldown y no revela si el correo existe.
- [ ] Funciona con teclado, lector de pantalla y móvil.
