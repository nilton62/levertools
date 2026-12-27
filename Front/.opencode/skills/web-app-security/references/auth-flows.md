# Flujos de autenticación

## Password

- Hash en servidor con Argon2id o bcrypt (coste adecuado).
- Nunca guardes ni loguees la contraseña.
- No hashes en cliente como sustituto del servidor.
- Mínimo 12 caracteres; permite passphrases; no limites caracteres raros.
- Compara en tiempo constante cuando aplique.

## Registro

- Valida email y fuerza de contraseña en servidor.
- Verifica email antes de acciones sensibles.
- No reveles si el email ya existe en endpoints públicos; usa respuesta genérica y email.
- Rate limit por IP y por cuenta.

## Login

- Respuesta genérica: “Credenciales inválidas”.
- Rate limit + backoff progresivo.
- Considera CAPTCHA tras intentos fallidos.
- Registra intentos fallidos sin password.
- No distingas “usuario no existe” de “password incorrecta”.

## Reset de contraseña

- Token aleatorio de un solo uso, hasheado en DB, expiración 15–60 min.
- Responde igual exista o no el email.
- Invalida sesiones tras el cambio.
- No incluyas el email en el token ni en la URL de forma reversible.

## Verificación de email

- Token de un solo uso y expiración.
- No permitas reutilizar el enlace.
- Rate limit de reenvío.

## OAuth / OIDC

- Authorization Code + PKCE para clientes públicos.
- `state` para CSRF del flujo.
- `nonce` para OIDC.
- Redirect URI exacta y allowlist; sin comodines amplios.
- No uses implicit flow ni tokens en fragment/query.
- Valida `iss`, `aud`, `exp` y firma en servidor.
- Guarda tokens en cookie `HttpOnly` o servidor, no en localStorage.

## MFA

- TOTP/WebAuthn en servidor.
- Códigos de recuperación hasheados.
- No bloquees al usuario si pierde el dispositivo; ofrece recuperación segura.
- Step-up para acciones críticas.

## Enumeración de usuarios

Evita diferencias en:

- Mensajes de error.
- Tiempo de respuesta.
- Código HTTP.
- Envío de email.

## Rate limiting

- Por IP, cuenta y endpoint.
- Backoff progresivo.
- No bloquees permanentemente por error del usuario.
- En servidor o gateway, no en cliente.

## Checklist

- [ ] Hash server-side.
- [ ] Respuestas genéricas.
- [ ] Rate limit y backoff.
- [ ] Reset/verify de un solo uso con expiración.
- [ ] OAuth con PKCE, state y nonce.
- [ ] Redirect URI allowlist.
- [ ] Tokens fuera de localStorage.
- [ ] Sesiones invalidadas tras cambio de contraseña.
