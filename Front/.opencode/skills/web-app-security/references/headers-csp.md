# Headers y CSP

## CSP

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
```

- Nonce por request; no reutilices.
- `strict-dynamic` con nonce en navegadores modernos.
- Evita `unsafe-inline`; si un tercero lo exige, aísla o reemplaza.
- `style-src 'unsafe-inline'` suele ser necesario con librerías; documenta la excepción.
- Reporta con `report-to`/`report-uri` en staging.

Plantilla en `../assets/csp-template.md`.

## Clickjacking

```
Content-Security-Policy: frame-ancestors 'none';
X-Frame-Options: DENY
```

- `frame-ancestors` es el estándar moderno.
- Si necesitas iframes propios, allowlist exacta.

## HSTS

```
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
```

- Solo en HTTPS y cuando todos los subdominios lo soportan.
- `preload` es difícil de revertir.

## Otros headers

```
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

- `nosniff` evita MIME sniffing.
- `Referrer-Policy` limita fuga de URLs.
- `Permissions-Policy` desactiva APIs no usadas.

## CORS

```
Access-Control-Allow-Origin: https://app.example.com
Access-Control-Allow-Credentials: true
Vary: Origin
```

- Nunca `*` con credenciales.
- Allowlist exacta de orígenes.
- No reflejes `Origin` sin validar.
- Limita métodos y headers.

## Caché

```
Cache-Control: no-store
```

- Respuestas autenticadas/sensibles: `no-store`.
- No cachees HTML con datos de usuario en CDN.
- Assets públicos con hash sí pueden cachearse.

## Cookies

- `Set-Cookie` con `HttpOnly`, `Secure`, `SameSite`.
- No envíes cookies a dominios de terceros.

## Checklist

- [ ] CSP activa y sin `unsafe-inline` en scripts.
- [ ] `frame-ancestors` configurado.
- [ ] HSTS en producción.
- [ ] `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- [ ] CORS allowlist, sin `*` con credenciales.
- [ ] `no-store` en respuestas autenticadas.
- [ ] Reportes CSP monitorizados.
