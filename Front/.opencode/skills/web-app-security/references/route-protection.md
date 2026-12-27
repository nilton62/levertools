# Protección de rutas

## Regla

La protección real vive en el servidor. El guard de cliente solo mejora la experiencia (evita parpadeos, redirige antes).

## Capas

1. **Servidor/API**: autenticación + autorización por recurso y rol.
2. **Middleware/BFF**: redirección y comprobación temprana, nunca única.
3. **Cliente**: guard de navegación y estado de sesión.
4. **UI**: ocultar acciones sin permiso, sin confiar en ello.

## Autorización

- Comprueba autenticación y permiso en cada endpoint.
- Verifica ownership: `WHERE id = ? AND owner_id = ?`.
- No confíes en IDs, roles ni precios enviados por el cliente.
- Usa un mapa de permisos explícito, no `if (role !== "user")`.
- Deniega por defecto.

## Respuestas

- `401` si no hay sesión válida.
- `403` si hay sesión pero falta permiso.
- `404` si revelar la existencia del recurso es un riesgo (IDOR).
- No devuelvas datos parciales de un recurso no autorizado.

## Redirect post-login

```ts
function safeRedirect(target: string | null): string {
  if (!target) return "/dashboard";
  if (!target.startsWith("/") || target.startsWith("//")) return "/dashboard";
  return target;
}
```

- Solo rutas internas allowlist.
- Bloquea `//evil.com`, `https://…`, `javascript:`.
- Codifica/decodifica con cuidado.

## Estado de sesión en cliente

- Muestra loading hasta resolver la sesión.
- No renderices contenido protegido antes.
- Si falla la sesión, redirige a login con `returnTo` seguro.
- Sincroniza logout entre pestañas.

## Next.js / React Router

- `middleware.ts` o loader: útil para redirigir, pero el endpoint sigue validando.
- Guard de React Router: UX; no sustituye API.
- No pongas lógica de autorización solo en el componente.

## IDOR

- El ID del recurso no es autorización.
- Comprueba tenant/owner en servidor.
- Testea acceso con usuario A a recurso de B.

## Checklist

- [ ] Cada endpoint valida sesión y permiso.
- [ ] Ownership comprobado, no solo rol.
- [ ] 401/403/404 coherentes.
- [ ] Redirect post-login allowlist.
- [ ] No se renderiza contenido antes de resolver sesión.
- [ ] Tests de acceso cruzado entre usuarios/tenants.
- [ ] Guard de cliente marcado como UX, no seguridad.
