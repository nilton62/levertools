# Requisito C — Seguridad multi-tenant

## Principio central

El aislamiento no depende de ningún parámetro que el visitante pueda enviar. La relación **dominio → Distribution Tenant → parámetro `siteId` → `origin_path`** está fijada en la configuración de CloudFront y en el backend; la petición del visitante solo aporta host (validado por TLS/SNI + asociación de dominio) y path (normalizado y validado). S3 permanece privado y solo CloudFront puede leerlo mediante OAC.

## Activos y límites de confianza

| Activo | Sensibilidad | Control |
| --- | --- | --- |
| Contenido publicado de cada tenant | Público por diseño, pero aislado por dominio | Origin path por tenant + caché separada por tenant + validación de dominio. |
| Contenido no publicado / borradores / secretos | Privado | Nunca se sube a buckets de CDN; staging fuera de los buckets públicos o en prefijos inaccesibles; solo snapshots publicados. |
| Credenciales AWS | Críticas | Perfil local/SSO para operación; rol IAM para runtime; nunca en frontend ni en HTML publicado. |
| Buckets S3 | Privados | Block Public Access, OAC, sin ListBucket, cifrado, versionado. |
| Configuración de tenants | Crítica | Solo backend con IAM acotado; sin acceso de usuarios finales a APIs AWS. |

Límite de confianza: Internet → CloudFront (TLS, dominio asociado, función de normalización, caché) → origen S3 con OAC. El backend no atiende tráfico de visitantes en esta arquitectura; solo publica y administra tenants.

## Amenazas y controles

| Riesgo | Escenario | Control |
| --- | --- | --- |
| **Acceso cruzado entre tenants** | Un visitante intenta leer `sites/{otroSiteId}/...` a través de su dominio. | El `origin_path` lo fija CloudFront con el parámetro `siteId` del tenant; el path del visitante se añade después y nunca puede salir del prefijo (S3 trata las claves literalmente; además la función rechaza `..` y traversal codificado). No se permite `ListBucket`; no se aceptan claves S3 desde el cliente. |
| **Origin path manipulable** | El visitante envía headers/query para cambiar el origen. | `siteId` es un parámetro de configuración de Distribution Tenant, no un forwarded value. No se reenvían headers ni query strings al origen; la cache policy no incluye headers/cookies/query. |
| **Host header manipulation** | Se envía `Host: victima.com` contra el routing endpoint u otro dominio. | CloudFront asocia el dominio al tenant por SNI/Host y responde solo por dominios configurados; un dominio no asociado no se sirve. La caché de CloudFront está separada por tenant/host; jamás se reenvía `Host` a S3. |
| **Cache poisoning** | Se intenta envenenar una entrada cacheada con headers/cookies/query maliciosos o respuestas de error. | Clave de caché = host/tenant + path normalizado; sin cookies, sin headers arbitrarios y sin query strings. Función `viewer-request` normaliza y rechaza rutas inválidas antes de la caché. `error_caching_min_ttl = 0` para no cachear errores de aprovisionamiento. |
| **Cache leakage** | Respuesta del tenant A servida al tenant B. | Un Distribution Tenant por dominio con su propio `siteId`; no se usa un tenant wildcard “pooled” que comparta un único prefijo de origen. Cada tenant tiene su propia entrada de caché por host y su propio origin path. |
| **Path traversal / codificaciones** | `/../`, `/%2e%2e/`, `%2f`, backslashes, `//`, caracteres nulos. | La función de CloudFront rechaza peticiones con segmentos `..`, `%2e`, `%2f`, `%5c`, `\`, `//` o bytes nulos; CloudFront también normaliza dot-segments. Se prueba en Fase 4 con `curl --path-as-is` y variantes codificadas. |
| **Sobrescritura de recursos ajenos** | El backend o un usuario intenta escribir en `sites/{otro}/...`. | El backend autoriza workspace/funnel/dominio y construye claves server-side; el rol de publicación IAM solo permite `s3:PutObject/DeleteObject` en `sites/*` con prefijo controlado. No hay escritura pública en S3. |
| **Archivos privados expuestos** | Se sube un borrador, backup o `.env` a un bucket servido. | Política de publicación: solo artefactos estáticos de snapshots publicados. Buckets dedicados exclusivamente a contenido público; nunca secretos. |
| **Contenido activo subido por usuarios** | Un usuario sube HTML/JS/SVG y se sirve en el mismo origen que el dominio. | Allowlist de MIME para assets (imágenes raster, fuentes); rechazar SVG, HTML, JS y PDF; `X-Content-Type-Options: nosniff`; CSP base; `Content-Disposition` cuando aplique. |
| **TLS / downgrade** | HTTP plano o TLS débil. | `viewer_protocol_policy = redirect-to-https`; `minimum_protocol_version = TLSv1.2_2021`; certificados gestionados/ACM con renovación automática; HSTS en response headers policy. |
| **Aprovisionamiento de dominio ajeno** | Alguien reclama un dominio que no controla. | Validación de propiedad mediante certificado gestionado de CloudFront (token servido en el dominio) o ACM DNS/HTTP; estado del dominio verificado antes de activar; `OnDomainTakeover` solo permitido en migraciones aprobadas. |
| **Confusión de tenant en plataforma** | Subdominios `*.levertools-sand.website` de distintos usuarios comparten origen. | Un tenant por subdominio con `siteId` propio; no se usa wildcard tenant compartido. El wildcard DNS de Namecheap solo resuelve; cada subdominio tiene su tenant y su prefijo. CloudFront no sirve subdominios sin tenant. |
| **Proxy DNS delante de SaaS Manager** | Un CNAME proxied (p. ej. Cloudflare naranja) oculta el Host/SNI original o rompe la validación ACM. | Todos los CNAME de tenants y registros de validación ACM se configuran **DNS-only** (sin proxy); `api.levertools.com` también DNS-only hacia la EC2 para conservar la IP real. |
| **Redirección apex mal aplicada** | Un atacante o configuración errónea redirige hosts de plataforma o rutas de validación. | La función solo redirige hosts personalizados sin `www` que no terminan en `.levertools-sand.website`, excluyendo `/.well-known/*`; nunca redirige `*.levertools-sand.website`. |
| **Dependencias confusas (OAC)** | Otro recurso de CloudFront intenta leer el bucket. | Política de bucket con `AWS:SourceArn` de la MTD de LeverTools; sin principal `*`; sin `ListBucket`. |

## Aislamiento de caché y query strings

- Política `lt-html`: sin cookies, sin headers (salvo los inherentes al host/tenant), sin query strings; compresión Gzip/Brotli. Las URLs con `?utm_source=…` o `?step=2` comparten la misma entrada de caché y el mismo HTML; cualquier variación por query debe resolverse en cliente o mediante un path versionado, nunca forwarding de query al origen.
- Política `lt-assets`: mismas reglas, TTL largo.
- La función de normalización no reenvía query strings al origen; no se configura origin request policy que las incluya.
- Respuestas de error: `custom_error_response` para 403/404 con `error_caching_min_ttl = 0`; los errores transitorios de S3 no quedan adheridos en caché.

## Cabeceras de seguridad (response headers policy `lt-security-headers`)

- `Strict-Transport-Security: max-age=63072000; includeSubDomains` (preload tras validar todos los subdominios).
- `X-Content-Type-Options: nosniff`.
- `Referrer-Policy: strict-origin-when-cross-origin`.
- `X-Frame-Options: SAMEORIGIN` o `Content-Security-Policy` con `frame-ancestors 'self'`.
- CSP base compatible con las landings freeform y Meta Pixel: `default-src 'self' https: data: blob:; script-src 'self' 'unsafe-inline' https://connect.facebook.net; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https:; frame-ancestors 'self'`. La CSP definitiva se valida contra landings reales (incluidos scripts inline y Meta Pixel) antes de activarla; no debe romper el HTML libre generado.
- No habilitar CORS abierto: las landings consumen sus propios recursos same-origin; si una landing necesita APIs externas se documenta por caso.

## S3 endurecido

- Block Public Access completo; sin website endpoint; sin ListBucket para CloudFront.
- Política de bucket con Deny de HTTP y Allow de `GetObject` solo a `cloudfront.amazonaws.com` con `AWS:SourceArn`.
- Bucket policy y ACLs: `BucketOwnerEnforced`; no se aceptan ACLs públicas.
- Versionado + SSE-S3; lifecycle de versiones noncurrent; `force_destroy = false`.
- Sin acceso directo de usuarios finales a S3; solo backend y CloudFront vía OAC.

## Riesgos residuales y bloqueos

- **SCP regional**: el bloqueo de S3/CloudFormation aplica fuera de `us-east-2`; en `us-east-2` la SCP no deniega y solo falta política IAM. La cuenta está en Paid plan y no se requiere Advanced features ni editar la SCP (ver [`15-aws-account-plan-analysis.md`](15-aws-account-plan-analysis.md)).
- `levertools-agent` solo tiene `ReadOnlyAccess`; sin la política acotada de plan/apply no se puede crear nada. No se deben asumir permisos efectivos hasta adjuntarla.
- El usuario `levertools-agent` no tiene MFA y usa una clave de acceso de larga duración; debe rotarse y migrarse a SSO/rol.
- WAF no está incluido en la arquitectura inicial (y AWS WAF con CloudFront no está disponible sin Advanced features); sin WAF, la protección se basa en TLS, validación de rutas y límites de CloudFront. Se reevalúa si hay abuso.
- La política CSP permisiva para scripts inline es una consecuencia del HTML libre generado; no reemplaza la sanitización en el backend ni la revisión de contenido de las landings.
- Los CNAME de tenants en Cloudflare/Namecheap/proveedor del cliente deben ser DNS-only; un proxy delante de CloudFront SaaS Manager rompe el ruteo por tenant y la validación de certificados. Los CNAME de validación ACM deben permanecer cargados para la renovación.

## Verificación obligatoria

Cada control de esta tabla tiene una prueba en [`12-validation-and-runbooks.md`](12-validation-and-runbooks.md): acceso directo S3 (403), acceso vía tenant (200), intento de traversal y variantes codificadas, intento de acceso a prefijo ajeno, variación de query strings, respuestas de error no cacheadas, cabeceras de seguridad y TLS.
