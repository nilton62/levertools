# Verify email

- **Ruta**: `/verify-email`
- **Objetivo**: verificar el correo con el código OTP de 6 dígitos enviado por Resend y activar la sesión.
- **Prioridad**: alta.

## Llegada y navegación

- Desde `/register` tras `202 verification_required`, con `email` y aviso en el estado de navegación (no en la URL).
- Desde `/login` cuando el backend responde `403 email_not_verified`, conservando `returnTo` interno si aplica.
- Salida: dashboard/returnTo al verificar; enlace a `/login`.

## Layout

- Usa `AuthShell` (split screen 52/48 en escritorio, una columna en móvil).
- Formulario centrado a `max-w-[420px]`.
- Aviso inicial en panel plano con borde de 1 px, sin gradientes ni glows.
- Campo de código en JetBrains Mono, centrado, con tracking amplio y `tabular-nums`; CTA primaria oro a ancho completo.

## Campos

- Email (prellenado si viene de registro/login; editable si se perdió el estado).
- Código de verificación (6 dígitos, `inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength=6`).

## Acciones

- Principal: "Verificar correo".
- Secundaria: "Reenviar código" (deshabilitada durante el cooldown de 60 s; muestra `Reenviar en Ns`).
- Footer: "Iniciar sesión".

## Estados

- **default**: formulario con email prellenado y código vacío.
- **loading**: botón con spinner y bloqueo de doble envío.
- **error**: `400 invalid_verification_code` / `409 email_already_verified` / `429 rate_limited` / error de red, con mensaje en español y `role="alert"`.
- **success**: sesión creada y redirección a dashboard o returnTo interno.
- **resend success**: mensaje genérico "Si el correo está pendiente de verificación, te enviamos un nuevo código." con `role="status"`.
- **resend cooldown**: botón deshabilitado con contador visible.
- **usuario ya autenticado**: redirección a `/dashboard`.

## Copy

- Título: "Verifica tu correo".
- Subtítulo: "Introduce el código de 6 dígitos que enviamos a tu correo."
- Ayuda del código: "El código vence en 10 minutos."
- Error de formato: "Escribe el código de 6 dígitos".
- Error de envío: "No pudimos verificar tu correo. Intenta de nuevo."

## Accesibilidad

- Labels visibles y asociados; `aria-invalid` y `aria-describedby` en email/código.
- `role="alert"` para errores y `role="status"` para avisos/reenvío.
- Foco visible con anillo oro; Enter envía el formulario.
- Contraste AA con tokens semánticos (`text-danger`, `text-success`, `text-muted` sobre `bg`/`surface`).

## Seguridad

- El código OTP y la sesión nunca se guardan en `localStorage`/`sessionStorage` ni se ponen en la URL.
- El email prellenado viaja en `location.state`, no en query string.
- La sesión real y la validación del OTP viven en el backend; el cliente solo es UX.
- El reenvío no revela si la cuenta existe.

## Criterios de aceptación

- [ ] Verificar con código válido crea sesión y entra al dashboard.
- [ ] Código incorrecto/expirado/consumido muestra error y permite reintentar.
- [ ] Reenviar respeta cooldown de 60 s y muestra feedback genérico.
- [ ] Funciona con teclado, lector de pantalla y móvil.
- [ ] No hay tokens/códigos en storage ni en la URL.
