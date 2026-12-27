# Manejo seguro de sesiones

## Cookie de sesión

```ts
res.cookie("session", sessionId, {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 1000 * 60 * 60 * 8,
});
```

- `HttpOnly`: no accesible a JS.
- `Secure`: solo HTTPS.
- `SameSite=Lax` por defecto; `Strict` para acciones sensibles.
- `Path=/` y sin `Domain` si usas `__Host-`.
- `__Host-session`: requiere `Secure`, `Path=/`, sin `Domain`.

## Qué no hacer

- No guardes tokens de auth en `localStorage` ni `sessionStorage`.
- No pongas el session ID en la URL.
- No uses cookies sin `HttpOnly` para sesión.
- No compartas cookies entre subdominios sin necesidad.

## Ciclo de vida

1. Login correcto → crear sesión nueva.
2. Rotar ID al autenticar (evita session fixation).
3. Rotar al elevar privilegios o cambiar contraseña.
4. Expiración absoluta (p. ej. 8–24 h) + inactividad (15–30 min).
5. Logout → destruir en servidor y borrar cookie.
6. Cambio de contraseña/rol → invalidar otras sesiones.

## CSRF

- `SameSite` ayuda, pero no es suficiente en todos los casos.
- Para mutaciones usa token CSRF (synchronizer token o double-submit).
- Verifica `Origin`/`Referer` como defensa adicional.
- No aceptes mutaciones por GET.
- El token CSRF no debe ser el de sesión.

## Multi-tab

- Sincroniza logout con `BroadcastChannel` o evento `storage`.
- Si una pestaña renueva sesión, las demás deben enterarse.
- Evita estados inconsistentes de “logueado” entre pestañas.

## Refresh tokens

- Preferible en cookie `HttpOnly` y rotación.
- Detecta reuso y revoca la familia.
- No los expongas a JS.
- Access token en memoria si es necesario.

## MFA y step-up

- MFA en servidor; el cliente solo muestra el reto.
- Step-up para acciones críticas (cambiar password, pagos).
- No confíes en un flag de cliente “mfa=true”.

## Logout

- Invalida en servidor.
- Borra cookies con los mismos flags.
- Limpia storage/caches del cliente.
- Redirige a login.
- Si hay otras sesiones, ofrece “cerrar todas”.

## Checklist

- [ ] Cookie `HttpOnly`, `Secure`, `SameSite`, `Path`.
- [ ] Sin tokens de auth en storage.
- [ ] Rotación al login y privilegios.
- [ ] Expiración absoluta e inactividad.
- [ ] Logout invalida servidor y cliente.
- [ ] CSRF en mutaciones.
- [ ] Multi-tab sincronizado.
- [ ] Refresh con rotación y detección de reuso.
