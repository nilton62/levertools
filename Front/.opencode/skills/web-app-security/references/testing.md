# Testing de seguridad

Infraestructura de tests (RTL/MSW/Playwright): ver `frontend-testing`. Aquí solo las verificaciones de seguridad.

## Tests de autorización

- Usuario A no accede a recurso de B (IDOR).
- Usuario normal no accede a admin.
- Sin sesión → 401.
- Con sesión sin permiso → 403 o 404 según diseño.
- Cambio de tenant/org no filtra datos.

```ts
test("usuario A no lee factura de B", async ({ request }) => {
  const res = await request.get("/api/invoices/inv-b", {
    headers: { cookie: sessionA },
  });
  expect([403, 404]).toContain(res.status());
});
```

## Playwright

- Login correcto e incorrecto.
- Logout invalida sesión.
- Expiración redirige a login.
- Redirect post-login no sale del dominio.
- Cookie `HttpOnly` no accesible a `document.cookie`.
- CSRF: request sin token falla.

## XSS

- Payloads en campos de texto, nombres, URLs y uploads.
- Verifica que se muestran escapados, no ejecutados.
- Prueba `dangerouslySetInnerHTML` si existe.
- Revisa atributos `href`/`src` con `javascript:`.

## CSRF

- Mutación con cookie válida pero sin token → rechazo.
- Token inválido/expirado → rechazo.
- `Origin` distinto → rechazo.

## Sesión

- Rotación al login.
- Cookie flags correctos.
- Logout invalida en servidor.
- Multi-tab consistente.
- No hay session ID en URL.

## Herramientas

- OWASP ZAP baseline.
- `npm audit` / `pnpm audit`.
- Revisión de lockfile y dependencias.
- Snyk/Dependabot si el equipo lo usa.
- Escaneo de secretos en el repo.

## CI

- Tests de authz en cada PR.
- Auditoría de dependencias.
- Lint de seguridad si existe.
- No bloquees por ruido sin triage.

## Checklist manual antes de release

- [ ] Login/logout/reset probados.
- [ ] IDOR probado.
- [ ] XSS en campos y URLs.
- [ ] CSRF en mutaciones.
- [ ] Cookie flags verificados.
- [ ] CSP/headers verificados.
- [ ] Secretos fuera del bundle.
- [ ] Dependencias auditadas.
