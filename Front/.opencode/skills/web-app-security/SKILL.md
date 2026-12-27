---
name: Web App Security
description: Protege aplicaciones web SaaS con autorización en servidor, validación y sanitización, cookies de sesión seguras, CSRF, XSS, CSP, OAuth/OIDC con PKCE, almacenamiento seguro y pruebas de seguridad. Úsala al implementar auth, rutas protegidas, formularios y sesiones.
---

# Web App Security

Guía para reducir el riesgo en el frontend y su integración con el backend. La regla central: **el cliente nunca es la frontera de seguridad**. La estética es de `frontend-design`, el flujo de `ui-ux-design` y el código de `react-best-practices`.

## Cuándo usar

- Implementar login, registro, logout, reset o MFA.
- Proteger rutas y acciones por rol/permiso.
- Validar y sanitizar entradas, URLs y HTML.
- Configurar cookies, CSRF, CSP y headers.
- Revisar storage, terceros y dependencias.
- No la uses para diseñar la pantalla (`frontend-design`) ni el flujo UX (`ui-ux-design`).

## Principios

- **Nunca confíes en el cliente**: validación y autorización real en servidor.
- **Defensa en profundidad**: guard + servidor + headers + validación.
- **Mínimo privilegio y mínimo dato**: pide y expón solo lo necesario.
- **Fallar cerrado**: denegar por defecto.
- **Sin secretos en el bundle**: todo `NEXT_PUBLIC_*`/`VITE_*` es público.
- **No reveles información**: errores de auth genéricos; 403/404 según el caso.
- **Sesión segura por defecto**: cookie `HttpOnly`, `Secure`, `SameSite`.

## Modelo de amenazas

Antes de implementar, identifica:

1. Activos: sesión, datos de usuario, pagos, API keys.
2. Actores: anónimo, usuario, admin, atacante autenticado.
3. Superficies: login, URLs, formularios, uploads, iframes, terceros.
4. Impacto y probabilidad.

Detalle en `references/threat-model.md`.

## Protección de rutas

- Un guard de cliente es **UX**, no seguridad: evita parpadeos y mejora navegación.
- El servidor debe comprobar autenticación y autorización en cada request/recurso.
- Verifica ownership (IDOR), no solo el rol.
- 401 si no autenticado; 403 si autenticado sin permiso; 404 si revelar existencia es un riesgo.
- Redirect post-login solo a rutas internas allowlist.
- No renderices contenido protegido antes de resolver la sesión.
- Middleware/guard de framework no sustituye la comprobación en el endpoint.

Detalle en `references/route-protection.md`.

## Validaciones

- Cliente: UX y feedback rápido; servidor: autoridad.
- Usa esquemas (Zod/Valibot) y allowlist de valores.
- Escapa por defecto; React ya escapa en JSX.
- `dangerouslySetInnerHTML` solo con HTML confiable y DOMPurify.
- Valida URLs y redirects contra allowlist; bloquea `javascript:` y `data:`.
- Valida uploads por tipo real, tamaño y nombre.
- Comprueba ownership en el servidor; no confíes en IDs del cliente.
- Evita mass assignment: whitelist de campos.

Detalle en `references/input-validation.md`.

## Sesiones

- Cookie de sesión `HttpOnly; Secure; SameSite=Lax|Strict; Path=/`.
- No guardes tokens de auth en `localStorage`; son accesibles a XSS.
- Rota la sesión al login y al elevar privilegios.
- Expiración absoluta + inactividad.
- Logout invalida en servidor y cliente; sincroniza pestañas.
- CSRF: `SameSite` + token/double-submit en mutaciones.
- Usa `__Host-`/`__Secure-` cuando aplique.

Detalle en `references/sessions.md`.

## Auth flows

- Password hashing server-side (Argon2id/bcrypt); nunca en cliente como sustituto.
- OAuth/OIDC con Authorization Code + PKCE, `state` y `nonce`.
- Sin implicit flow; sin tokens en la URL.
- Redirect URI exacta y allowlist.
- Reset/verificación con tokens de un solo uso y expiración.
- MFA y rate limiting en servidor.
- Evita enumeración de usuarios en login/reset.

Detalle en `references/auth-flows.md`.

## Headers y CSP

- CSP con nonce/hash y `strict-dynamic` cuando sea viable.
- `frame-ancestors` para clickjacking.
- HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- CORS restrictivo; nunca `*` con credenciales.
- No cachees respuestas autenticadas/sensibles.

Detalle en `references/headers-csp.md` y `assets/csp-template.md`.

## Almacenamiento cliente

- Solo datos no sensibles en `localStorage`/`sessionStorage`/IndexedDB.
- Asume que cualquier dato en el cliente puede filtrarse por XSS.
- Limpia storage y caches al logout.
- Variables de entorno públicas son visibles en el bundle.

Detalle en `references/client-storage.md`.

## Terceros

- SRI para scripts CDN cuando aplique.
- iframes con `sandbox` y allowlist.
- Audita dependencias y lockfile.
- No cargues SDKs con permisos excesivos.

## Errores y logging

- Errores de auth genéricos (“Credenciales inválidas”).
- No devuelvas stack traces ni detalles internos.
- No loguees tokens, cookies, passwords ni PII.
- Registra eventos de seguridad (login fallido, cambio de rol) sin datos sensibles.

## Testing

- Tests de autorización por rol y ownership (IDOR).
- Flujos de login/logout/expiración/redirect (infraestructura en `frontend-testing`).
- ZAP o similar para escaneo base.
- `npm audit`/lockfile en CI.
- Checklist manual antes de release.

Detalle en `references/testing.md` y `references/security-checklist.md`.

## Anti-patrones

- Guard solo en cliente.
- Token de auth en `localStorage`.
- `innerHTML`/`dangerouslySetInnerHTML` sin sanitizar.
- CORS `*` con credenciales.
- CSRF ausente en mutaciones con cookies.
- Sesión que no rota al login.
- Mensajes que revelan si el email existe.
- Secretos en `NEXT_PUBLIC_*`/`VITE_*`.
- Confiar en validación HTML (`required`, `type=email`).
- Cachear respuestas autenticadas en CDN.

## Flujo de trabajo

1. Modelar amenazas y activos.
2. Diseñar auth y sesión (servidor + cliente).
3. Implementar validación y autorización en servidor.
4. Configurar cookies, CSRF y headers.
5. Revisar storage y terceros.
6. Testear authz, XSS, CSRF y sesión.
7. Pasar `references/security-checklist.md`.

## Referencias

- `references/threat-model.md`
- `references/route-protection.md`
- `references/input-validation.md`
- `references/sessions.md`
- `references/auth-flows.md`
- `references/headers-csp.md`
- `references/client-storage.md`
- `references/testing.md`
- `references/security-checklist.md`
- `assets/csp-template.md`
- `assets/session-cookie-example.md`
