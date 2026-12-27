# Flujo de autenticación

Pantallas: [Register](../screens/auth-register.md), [Verify email](../screens/auth-verify-email.md), [Login](../screens/auth-login.md), [Forgot password](../screens/auth-forgot-password.md), [Reset password](../screens/auth-reset-password.md).

```mermaid
flowchart TD
  A[/register] --> B{¿Datos válidos?}
  B -- No --> C[Errores junto al campo]
  C --> A
  B -- Sí --> D[POST /api/auth/register]
  D --> E[202 verification_required]
  E --> F[/verify-email]
  F --> G{¿Código de 6 dígitos?}
  G -- No --> H[Error genérico de código]
  H --> F
  G -- Sí --> I[POST /api/auth/verify-email]
  I --> J[Sesión + CSRF + cookie HttpOnly]
  J --> K[Dashboard o returnTo interno]

  L[/login] --> M{¿Credenciales válidas?}
  M -- No --> N[Error genérico]
  N --> L
  M -- Email sin verificar --> O[403 email_not_verified]
  O --> F
  M -- Sí --> K

  P[/forgot-password] --> Q[POST /api/auth/forgot-password]
  Q --> R[202 genérico]
  R --> S[/reset-password]
  S --> T[POST /api/auth/reset-password con email + código + nueva contraseña]
  T --> U[204; sesiones revocadas]
  U --> L
```

## Reglas

- El registro no crea sesión: el backend envía un OTP de 6 dígitos por Resend y devuelve `202 verification_required`.
- La sesión solo se crea tras `POST /api/auth/verify-email`; la cookie es `HttpOnly` y el CSRF se guarda en memoria.
- El login de una cuenta sin verificar con contraseña correcta redirige a `/verify-email` con el email prellenado.
- El código OTP tiene 6 dígitos, vence en 10 min (verificación) o 15 min (recuperación), máximo 5 intentos y reenvío mínimo cada 60 s.
- `reenviar código` y `forgot-password` responden siempre de forma genérica; la UI no revela si el email existe.
- No guardar tokens, códigos OTP ni contraseñas en `localStorage`/`sessionStorage`; no colocar códigos ni tokens en la URL.
- `returnTo` solo acepta rutas internas (`/` sin `//`); el destino por defecto es `/dashboard`.
- Bloquear doble envío y conservar los datos del formulario ante error.
- Errores de credenciales/código en español, anunciados con `role="alert"`/`aria-live`; estados de carga en botones.

## Estados

- default, validating, loading, error, success, rate-limited, cooldown de reenvío.

## Criterios de aceptación

- [ ] Registro válido navega a `/verify-email` con el email prellenado y aviso de código enviado.
- [ ] Código correcto en `/verify-email` crea sesión y entra al dashboard.
- [ ] Código incorrecto/expirado/consumido muestra error genérico y permite reintentar o reenviar.
- [ ] Reenvío deshabilitado durante el cooldown de 60 s y feedback genérico.
- [ ] Login sin verificar redirige a `/verify-email`; login inválido mantiene error genérico.
- [ ] Forgot envía código y navega a `/reset-password`; reset correcto actualiza contraseña y permite volver a login.
- [ ] `returnTo` externo se ignora; teclado, foco visible y móvil funcionan.
