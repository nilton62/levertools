# Forgot password

- **Ruta**: `/forgot-password`
- **Objetivo**: solicitar un código OTP de recuperación de contraseña por correo.
- **Prioridad**: media.

## Layout

- `AuthShell` con formulario a `max-w-[420px]`.
- Campo email y CTA primaria oro a ancho completo.

## Acciones

- Principal: "Enviar código" -> `POST /api/auth/forgot-password`.
- Secundaria: "Volver a iniciar sesión" -> `/login`.

## Estados

- **default**: email vacío.
- **loading**: botón con spinner y bloqueo de doble envío.
- **error**: error de red/validación con `role="alert"`.
- **success**: navegación a `/reset-password` con email y aviso genérico en `location.state`.

## Copy

- Título: "Recupera tu contraseña".
- Subtítulo: "Te enviaremos un código de 6 dígitos si el correo existe."
- Éxito: "Si el correo existe, te enviamos un código de 6 dígitos para restablecer tu contraseña."

## Seguridad y accesibilidad

- La respuesta del backend es siempre `202` genérica; no se revela si el correo existe.
- El email no se incluye en la URL; se pasa por estado de navegación y queda editable en la pantalla siguiente.
- Labels visibles, foco visible, error anunciado y Enter envía el formulario.

## Criterios de aceptación

- [ ] Enviar un email válido navega a `/reset-password` con aviso y email prellenado.
- [ ] El botón se bloquea durante el envío.
- [ ] No se muestra si el correo existe o no.
