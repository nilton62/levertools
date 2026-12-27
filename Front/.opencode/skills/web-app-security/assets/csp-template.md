# Plantilla CSP

## Base con nonce

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'nonce-{NONCE}' 'strict-dynamic';
  style-src 'self' 'nonce-{NONCE}';
  img-src 'self' data: https:;
  font-src 'self';
  connect-src 'self' https://api.example.com;
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self';
  object-src 'none';
  upgrade-insecure-requests;
```

- Genera un nonce nuevo por request.
- No reutilices nonces entre respuestas.
- `strict-dynamic` permite scripts cargados por uno confiable.

## Next.js (App Router)

```ts
// middleware.ts — genera nonce y añade header
const nonce = Buffer.from(crypto.randomUUID()).toString("base64");

const csp = `
  default-src 'self';
  script-src 'self' 'nonce-${nonce}' 'strict-dynamic';
  style-src 'self' 'nonce-${nonce}';
  img-src 'self' data: https:;
  connect-src 'self' https://api.example.com;
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self';
  object-src 'none';
`;

response.headers.set("Content-Security-Policy", csp.replace(/\s{2,}/g, " ").trim());
```

- Pasa el nonce al `<Script nonce={nonce}>` cuando aplique.
- Verifica que el framework no inyecte scripts inline sin nonce.

## Excepciones comunes

- `style-src 'unsafe-inline'`: muchas librerías lo requieren; documenta y limita.
- `img-src data:`: necesario para algunos placeholders.
- `connect-src` con dominios de API, analytics y websockets.

## Reporte

```
Content-Security-Policy-Report-Only: ... ; report-to csp-endpoint
Reporting-Endpoints: csp-endpoint="https://example.com/csp-report"
```

- Empieza en `Report-Only` en staging.
- Revisa reportes antes de bloquear.
- No expongas datos sensibles en el reporte.

## Errores comunes

- Nonce que no coincide con el script.
- `unsafe-inline` que anula la protección.
- Olvidar `frame-ancestors`.
- `connect-src` sin el dominio real de la API.
- CSP en HTML pero no en todas las respuestas.

## Verificación

1. Abre DevTools → Console y busca violaciones CSP.
2. Revisa Network → headers.
3. Prueba login, navegación y acciones críticas.
4. Confirma que no hay scripts bloqueados necesarios.
