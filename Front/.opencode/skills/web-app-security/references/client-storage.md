# Almacenamiento en el cliente

## Regla

Asume que cualquier dato en el navegador puede ser leído por XSS o por una extensión. No guardes secretos ni tokens de auth.

## Comparativa

| Storage | Persistencia | Accesible a JS | Uso |
| --- | --- | --- | --- |
| Cookie `HttpOnly` | Configurable | No | Sesión |
| Cookie normal | Configurable | Sí | Preferencias no sensibles |
| `localStorage` | Hasta borrar | Sí | Tema, idioma, flags no sensibles |
| `sessionStorage` | Pestaña | Sí | Estado temporal no sensible |
| IndexedDB | Hasta borrar | Sí | Datos offline no sensibles |
| Memoria | Pestaña | Sí | Access token efímero |

## Qué no guardar

- Session ID / refresh token / access token de auth.
- Passwords.
- API keys o secretos.
- Datos personales sensibles innecesarios.
- Respuestas completas de API con PII.

## Variables de entorno

- `NEXT_PUBLIC_*`, `VITE_*`, `PUBLIC_*` se incluyen en el bundle.
- Son públicas por diseño, aunque el repo sea privado.
- Secretos solo en servidor (sin prefijo público).
- Revisa el bundle en busca de claves antes de release.

## Limpieza

- Al logout: borra storage, caches y estado en memoria.
- Al cambiar de usuario: no reutilices datos del anterior.
- Cierra sesiones de terceros si aplica.

## XSS

- Cualquier script inyectado puede leer storage.
- Por eso la sesión va en cookie `HttpOnly`.
- Sanitiza HTML y evita `eval`/`new Function`.

## Persistencia offline

- IndexedDB solo con datos no sensibles.
- Cifrar en cliente no sustituye la autorización; la clave también está en cliente.
- Limita retención y ofrece borrado.

## Checklist

- [ ] Sin tokens de auth en storage.
- [ ] Sin secretos en variables públicas.
- [ ] Storage limpiado al logout.
- [ ] Datos sensibles solo en servidor/cookie HttpOnly.
- [ ] Bundle revisado antes de release.
- [ ] Offline sin PII innecesaria.
