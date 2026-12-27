# Checklist de seguridad — previa a release

## Rutas y autorización

- [ ] Cada endpoint valida sesión.
- [ ] Cada endpoint valida permiso/rol.
- [ ] Ownership/tenant comprobado (IDOR).
- [ ] 401/403/404 coherentes y sin fuga.
- [ ] Guard de cliente es solo UX.
- [ ] Redirect post-login allowlist.
- [ ] No se renderiza contenido protegido antes de resolver sesión.

## Validación y XSS

- [ ] Validación server-side en todos los inputs.
- [ ] Esquemas/allowlist, no blocklist.
- [ ] Sin `dangerouslySetInnerHTML` con datos de usuario.
- [ ] DOMPurify si hay HTML.
- [ ] URLs/redirects validados.
- [ ] Uploads validados por tipo real y tamaño.
- [ ] Mass assignment evitado.
- [ ] Errores sin stack ni detalles internos.

## Sesiones

- [ ] Cookie `HttpOnly`, `Secure`, `SameSite`, `Path`.
- [ ] Sin tokens de auth en storage.
- [ ] Rotación al login/privilegios.
- [ ] Expiración absoluta e inactividad.
- [ ] Logout invalida servidor y cliente.
- [ ] CSRF en mutaciones.
- [ ] Multi-tab sincronizado.
- [ ] Refresh con rotación y detección de reuso.

## Auth

- [ ] Password hashing server-side.
- [ ] Respuestas genéricas (sin enumeración).
- [ ] Rate limit y backoff.
- [ ] Reset/verify de un solo uso.
- [ ] OAuth con PKCE, state y nonce.
- [ ] Redirect URI allowlist.
- [ ] MFA/step-up si aplica.

## Headers y transporte

- [ ] HTTPS y HSTS.
- [ ] CSP sin `unsafe-inline` en scripts.
- [ ] `frame-ancestors`/`X-Frame-Options`.
- [ ] `X-Content-Type-Options: nosniff`.
- [ ] `Referrer-Policy` y `Permissions-Policy`.
- [ ] CORS allowlist, sin `*` con credenciales.
- [ ] `no-store` en respuestas autenticadas.

## Cliente

- [ ] Sin secretos en `NEXT_PUBLIC_*`/`VITE_*`.
- [ ] Storage limpiado al logout.
- [ ] Bundle revisado por claves.
- [ ] Terceros con SRI/sandbox cuando aplique.
- [ ] Dependencias auditadas.

## Testing

- [ ] Tests de authz/IDOR.
- [ ] XSS en campos y URLs.
- [ ] CSRF en mutaciones.
- [ ] Sesión/expiración/logout.
- [ ] ZAP o escaneo base.
- [ ] Checklist manual completada.

## Coherencia con otras skills

- [ ] El flujo UX viene de `ui-ux-design`.
- [ ] La estética viene de `frontend-design`.
- [ ] La implementación sigue `react-best-practices`.
- [ ] La caché no contradice `frontend-performance`.
