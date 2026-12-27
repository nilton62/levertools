# Ejemplo de cookie de sesión

## Configuración

```ts
const SESSION_COOKIE = "__Host-session";

res.cookie(SESSION_COOKIE, sessionId, {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 1000 * 60 * 60 * 8,
});
```

`__Host-` requiere:

- `Secure`
- `Path=/`
- Sin `Domain`
- Origen HTTPS

## Login

1. Valida credenciales en servidor.
2. Crea una sesión nueva con ID aleatorio (≥ 128 bits).
3. Destruye la sesión previa si existía.
4. Set-cookie con flags.
5. Devuelve usuario mínimo (sin tokens ni PII innecesaria).

## Logout

```ts
res.clearCookie(SESSION_COOKIE, {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
});
```

- Destruye la sesión en el store del servidor.
- Limpia storage del cliente.
- Sincroniza otras pestañas.

## Rotación

- Al login.
- Al elevar privilegios.
- Al cambiar contraseña.
- Al cambiar de tenant/rol.

## CSRF (double-submit)

```ts
// Servidor: cookie no HttpOnly + header en mutaciones
const cookieToken = req.cookies["csrf"];
const headerToken = req.get("x-csrf-token");

if (!cookieToken || cookieToken !== headerToken) {
  return res.status(403).end();
}
```

- El token CSRF no es el session ID.
- Solo para mutaciones.
- Compara en tiempo constante si es posible.
- `SameSite` ayuda, pero no sustituye el token.

## Expiración

- Absoluta: 8–24 h según riesgo.
- Inactividad: 15–30 min en paneles sensibles.
- Renovación solo si la sesión sigue válida.
- No renueves indefinidamente sin reautenticación.

## Multi-tab

```ts
const channel = new BroadcastChannel("auth");
channel.postMessage({ type: "logout" });
```

- Al recibir logout, limpia estado y redirige.
- Al renovar, notifica para evitar sesiones divergentes.

## Checklist

- [ ] `HttpOnly`, `Secure`, `SameSite`, `Path`.
- [ ] Sin session ID en URL.
- [ ] Rotación al login.
- [ ] Expiración absoluta e inactividad.
- [ ] Logout invalida servidor.
- [ ] CSRF en mutaciones.
- [ ] Multi-tab sincronizado.
