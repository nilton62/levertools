# Register

- **Ruta**: `/register`
- **Objetivo**: crear una cuenta y enviar un código OTP de verificación al correo.
- **Prioridad**: alta.

## Layout

- `AuthShell` (split screen en escritorio, una columna en móvil); formulario a máximo 420 px.
- Superficie plana con borde de 1 px y tokens semánticos; sin gradientes ni sombras decorativas.

## Campos

- Nombre.
- Email.
- Contraseña (mínimo 12 caracteres).
- Confirmar contraseña.
- Checkbox de términos y privacidad.

## Acciones

- Principal: "Crear cuenta" -> `POST /api/auth/register`.
- Secundaria: "Iniciar sesión" -> `/login`.

## Estados

- **default**: formulario vacío.
- **validating**: errores junto al campo.
- **loading**: botón con spinner y bloqueo de doble envío.
- **error**: mensaje general en español si falla el registro (email duplicado, validación, red, rate limit).
- **success**: el backend responde `202 verification_required` y se navega a `/verify-email` con email/aviso en `location.state`, sin crear sesión.

## Datos backend

- `POST /api/auth/register` `{name,email,password}` -> `202 { status:"verification_required", email, expiresInSeconds, resendAfterSeconds }`.
- El código OTP de 6 dígitos se envía por Resend; la sesión se crea en `/verify-email`.

## Copy

- Título: "Crea tu cuenta".
- Subtítulo: "Empieza a construir tu primer funnel."
- Error de email: "Revisa el formato del correo".
- Error de contraseña: "Usa al menos 12 caracteres".
- Error general: "No pudimos crear tu cuenta. Intenta de nuevo."

## Accesibilidad

- Labels visibles, no solo placeholder.
- `aria-invalid` y `aria-describedby` en errores.
- Foco al primer campo con error.
- Submit con Enter.
- Checkbox con label clickeable.

## Nota de seguridad

No hay sesión ni tokens en storage durante el registro. La verificación se completa con el OTP enviado al correo; la sesión se crea como cookie `HttpOnly` en `/verify-email`.

## Criterios de aceptación

- [ ] Se puede completar el registro con datos válidos.
- [ ] Los errores aparecen junto al campo.
- [ ] El botón no se puede enviar dos veces.
- [ ] En éxito navega a `/verify-email` con aviso de código enviado.
- [ ] Funciona con teclado y en móvil.
