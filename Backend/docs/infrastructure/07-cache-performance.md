# Requisito E — Caché y rendimiento

## Políticas de caché

### `lt-html` (comportamiento default: `/`, `*.html`, rutas de funnel)

| Parámetro | Valor | Motivo |
| --- | --- | --- |
| MinTTL | `0` | Respetar el `Cache-Control` del origen si es menor. |
| DefaultTTL | `60` s | Actualizaciones de HTML rápidas aun sin invalidación. |
| MaxTTL | `300` s | Techo corto para HTML. |
| Query strings | No incluidas en la clave | `?utm_*`, `?step=2`, etc. no generan entradas distintas ni se reenvían al origen. |
| Cookies | No incluidas | Contenido público; evita fragmentación y fuga de sesión. |
| Headers | Ninguno en la clave | Evita cache poisoning por headers arbitrarios. |
| Compresión | Gzip + Brotli activados | HTML/CSS/JS comprimidos automáticamente por CloudFront. |
| `viewer_protocol_policy` | `redirect-to-https` | Fuerza HTTPS. |

### `lt-assets` (comportamiento `/assets/*`)

| Parámetro | Valor | Motivo |
| --- | --- | --- |
| MinTTL | `0` | Permitir `Cache-Control` del origen. |
| DefaultTTL | `86400` s (1 día) | Fallback si el objeto no trae `Cache-Control`. |
| MaxTTL | `31536000` s (1 año) | Permite `immutable` en assets con hash. |
| Query strings / cookies / headers | No incluidas | Misma política de clave mínima. |
| Compresión | Gzip + Brotli | Aplica a SVG/JS/CSS si existieran; las imágenes ya están comprimidas. |
| `viewer_protocol_policy` | `redirect-to-https` | Fuerza HTTPS. |

- **HTML**: `Cache-Control: public, max-age=60` en S3. La política lo acota entre 0 y 300 s.
- **CSS/JS con hash**: `Cache-Control: public, max-age=31536000, immutable`.
- **Imágenes con hash**: `Cache-Control: public, max-age=31536000, immutable`.
- **Uploads sin hash**: `Cache-Control: public, max-age=86400`; si se reemplaza el archivo, se invalida su URL o se publica con un `assetId` nuevo.
- No se configura `origin_request_policy` que reenvíe headers, cookies o query strings; la petición al origen S3 solo lleva el path normalizado y la firma OAC.

## Invalidaciones

- La API de CloudFront SaaS Manager tiene invalidación **por Distribution Tenant**: `CreateInvalidationForDistributionTenant` (CLI `aws cloudfront create-invalidation-for-distribution-tenant --id <tenant_id>`). El backend debe usarla con el ID del tenant, no con el de la MTD, para no afectar a otros tenants.
- Al publicar se invalidan **solo rutas HTML** modificadas, por ejemplo:
  - `/p/{slug}/`
  - `/p/{slug}/index.html`
  - `/p/{slug}/step-2/` y `/p/{slug}/step-2/index.html` si cambia
  - `/` si se publica la portada del dominio
- **Nunca** invalidar `/assets/*` ni `/*` de forma rutinaria: los assets tienen hash inmutable y la invalidación masiva destruye la caché de todos los tenants si se hiciera sobre la MTD. `/*` solo como emergencia operativa aprobada y acotada al tenant.
- La invalidación es asíncrona; el backend debe registrar `Invalidation.Id` y consultar su estado si necesita confirmar.
- El TTL corto de HTML (`60 s`) actúa como red de seguridad si una invalidación falla.

## Normalización de rutas y redirección canónica (`lt-path-rewrite`)

CloudFront Function en `viewer-request` (asociada a los comportamientos que sirven HTML y assets):

- **Redirección a `www` (solo dominios personalizados)**: si el host no termina en `.levertools-sand.website` y no empieza por `www.`, responde `301` a `https://www.<host><uri><query>` preservando path y query (con escape de query string). Exceptúa `/.well-known/*` para no interferir con la validación de certificados. `*.levertools-sand.website`, `app.*` y `api.*` nunca pasan por esta regla porque no pertenecen a esta distribución (o no son hosts personalizados).
- Rechaza con `400` cualquier URI que contenga:
  - segmentos `..` o `.` explícitos,
  - `%2e`, `%2f`, `%5c`, `%00` (cualquier variante de traversal o byte nulo),
  - `\` o `//`,
  - caracteres de control.
- No reenvía query strings al origen (no se usan para resolver archivos).
- Resuelve rutas de documento:
  - `/` y cualquier ruta terminada en `/` → `<ruta>index.html`.
  - Rutas sin extensión (p. ej. `/p/matcha`) → `/p/matcha/index.html` (se elige rewrite para evitar un salto extra).
  - Rutas con extensión (`.html`, `.css`, `.js`, `.png`, etc.) se dejan intactas.
- `/assets/*` no se reescribe; solo se valida traversal (y la redirección de host si aplica).
- La redirección va antes de la caché (viewer-request); las respuestas `301` no necesitan ocupar caché de origen. El host canónico `www` sí se cachea normalmente.
- El código final se prueba con casos unitarios locales y en Fase 4 con `curl --path-as-is` y con peticiones al apex y a `www`.

## Errores

- `custom_error_response` para `403` y `404` devolviendo `404` (S3 sin ListBucket responde 403 para objetos inexistentes; se normaliza a 404) con `error_caching_min_ttl = 0`.
- Opcional: página estática `/404.html` por tenant si el backend la publica; no bloquear la respuesta si no existe.
- Los errores 5xx de origen no se cachean (TTL 0).
- No cachear respuestas de aprovisionamiento (certificado pendiente, tenant no desplegado): las respuestas de error de CloudFront para dominios no listos no deben quedar adheridas; `error_caching_min_ttl = 0`.

## Rendimiento y protocolos

- **Compresión**: `compress = true` + Gzip y Brotli en cache policies; CloudFront comprime HTML/CSS/JS/SVG en el borde.
- **HTTP/2 y HTTP/3**: habilitar `http_version = "http2and3"` si el recurso multi-tenant lo soporta en el provider (verificar en Fase 3); si no, dejar HTTP/2 por defecto y documentar.
- **TLS**: mínimo `TLSv1.2_2021` en la MTD y certificados de tenant; HSTS en la response headers policy.
- **Caché de borde**: HTML corto, assets largo; sin cookies ni query en la clave maximiza el hit ratio. Las landings están optimizadas para servir assets estáticos desde el mismo dominio.
- **S3**: sin transferencia innecesaria; OAC; objetos pequeños; no habilitar website hosting.
- **Origen**: no se necesita Origin Shield ni Anycast IP al inicio; se reevalúa con métricas de latencia y tráfico.
- **Función**: CloudFront Function (no Lambda@Edge) para minimizar latencia/costo; límite de ejecución <1 ms típico.
- **Medición**: revisar métricas de CloudFront (requests, bytes, 4xx/5xx, cache hit ratio) y costos en CloudWatch; no se incluye logging v2 en la primera iteración (opcional posterior).

## Cabeceras de respuesta

La response headers policy `lt-security-headers` añade:

- `Strict-Transport-Security`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy`
- `X-Frame-Options` / `frame-ancestors`
- CSP base compatible con landings freeform y Meta Pixel (ver [`05-security-multitenant.md`](05-security-multitenant.md))

No añadir CORS abierto; no cachear respuestas con `Set-Cookie` (S3 no las emite).

## Pruebas de aceptación de caché

- [ ] `curl -I` a HTML muestra `cache-control: max-age=60` y `x-cache: Hit from cloudfront` tras la segunda petición.
- [ ] `curl -I` a asset con hash muestra `cache-control: max-age=31536000, immutable` y hit de caché.
- [ ] Tras publicar HTML nuevo e invalidar, la URL devuelve el contenido nuevo en la siguiente petición; los assets con hash siguen en `Hit`.
- [ ] Query string distinta (`?utm_source=a` vs `?utm_source=b`) devuelve el mismo objeto y no crea misses si no hay query en la clave.
- [ ] Un 404 no queda cacheado: crear el archivo después y comprobar que se sirve sin esperar TTL.
- [ ] `Accept-Encoding: br` devuelve `content-encoding: br` en HTML/CSS/JS.
- [ ] `curl --http2` negocia HTTP/2; `curl --http3` si está habilitado.
