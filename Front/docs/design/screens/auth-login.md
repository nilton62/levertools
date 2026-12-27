# Login

- **Ruta**: `/login`
- **Objetivo**: autenticarse y entrar al dashboard.
- **Prioridad**: alta.

## Layout

- `AuthShell`: panel izquierdo `elevated` con titular y palabra clave en oro; formulario a la derecha sobre `bg`, ancho máximo 420 px.
- Móvil: una sola columna, CTA a ancho completo.

## Campos

- Email.
- Contraseña.
- Checkbox "Recordarme".
- Link "¿Olvidaste tu contraseña?" -> `/forgot-password`.

## Acciones

- Principal: "Entrar".
- Secundaria: "Crear cuenta" -> `/register`.
- Recuperación -> `/forgot-password`.
- Demo: "Usar credenciales demo" completa `ana@levertools.test` / `lever12345678`.

## Estados

- **default**.
- **loading** con spinner y bloqueo de doble envío.
- **error**: "Credenciales inválidas" genérico para 401, sin revelar si el email existe.
- **email sin verificar**: `403 email_not_verified` redirige a `/verify-email` con el email prellenado y aviso; conserva `returnTo` interno seguro.
- **success**: redirección a `/dashboard` o `returnTo` interno validado (solo rutas que empiezan por `/` y no `//`).
- **rate-limited**: "Demasiados intentos. Espera un momento." (`429`).

## Datos backend

- `POST /api/auth/login` -> `AuthResponse` + cookie `HttpOnly` + `csrfToken`.
- `403 email_not_verified` -> flujo de verificación OTP.
- `401 invalid_credentials` -> error genérico.

## Copy

- Título: "Inicia sesión".
- Subtítulo: "Vuelve a tus funnels y sigue construyendo."
- Error: "Credenciales inválidas".
- Recuperación: "¿Olvidaste tu contraseña?".

## Accesibilidad

- Labels visibles.
- Foco visible en inputs y botón.
- Enter envía el formulario.
- Error anunciado con `role="alert"`.
- `returnTo` solo acepta rutas internas.

## Nota de seguridad

La sesión real vive en cookie `HttpOnly; Secure; SameSite` gestionada por el backend; el CSRF se guarda en memoria. No hay tokens en storage.

## Criterios de aceptación

- [ ] Login verificado redirige al dashboard o returnTo interno seguro.
- [ ] Login inválido muestra error genérico.
- [ ] Login sin verificar redirige a `/verify-email` con aviso.
- [ ] El botón se bloquea durante el envío.
- [ ] `returnTo` externo se ignora.
- [ ] Funciona con teclado y en móvil.
