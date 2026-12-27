# Requisito B — Amazon S3 y publicación de funnels

## Buckets

| Bucket propuesto | Contenido | Región |
| --- | --- | --- |
| `levertools-prod-funnels-024902988681` | HTML, CSS y JS renderizados por funnel. | `us-east-2` |
| `levertools-prod-assets-024902988681` | Imágenes y recursos subidos por usuarios. | `us-east-2` |

Los sufijos con `account_id` garantizan unicidad global; los nombres definitivos se parametrizan y confirman en Fase 3. Los buckets se crean en **`us-east-2`** (región seleccionada del proyecto, permitida por la SCP regional); los orígenes de CloudFront usan el dominio regional `bucket.s3.us-east-2.amazonaws.com` (sin website endpoint).

### Configuración obligatoria de ambos buckets

- **Block Public Access**: `block_public_acls`, `block_public_policy`, `ignore_public_acls`, `restrict_public_buckets` en `true`.
- **Object Ownership**: `BucketOwnerEnforced` (ACLs deshabilitadas).
- **Acceso público directo**: prohibido; sin website hosting; sin políticas que concedan `s3:GetObject` a `*` ni a usuarios/roles ajenos a la plataforma.
- **Versionado**: activado (`Enabled`).
- **Cifrado en reposo**: SSE-S3 (`AES256`) por defecto (opción futura: SSE-KMS con CMK propia, costo adicional).
- **Política de bucket**:
  - Denegar transporte no TLS (`aws:SecureTransport = false`).
  - Permitir únicamente `s3:GetObject` al principal de servicio `cloudfront.amazonaws.com`, con condición `AWS:SourceArn = arn:aws:cloudfront::024902988681:distribution/<MTD_ID>` y recurso `arn:aws:s3:::<bucket>/sites/*`.
  - **No** conceder `s3:ListBucket` a CloudFront.
- **Protección contra borrado**: `force_destroy = false` en Terraform; lifecycle para noncurrent versions (p. ej. 90 días) y abortar multipart incompletos (7 días).
- **Sin logs de acceso dentro del mismo bucket**: si se habilita logging, usar un bucket separado con su propia política.
- El bucket de assets puede tener una política de respuesta (response headers) distinta para forzar `X-Content-Type-Options: nosniff`; la validación de MIME se hace en el backend al subir.

## Estructura de claves

```text
# Bucket funnels
sites/
  {siteId}/
    p/
      {funnelSlug}/
        index.html
        step-2/index.html
        step-3/index.html
        assets/
          app.<hash>.css
          runtime.<hash>.js
    index.html                 # opcional: landing principal del dominio
    rome.html / 404.html       # opcional: páginas estáticas del sitio

# Bucket assets
sites/
  {siteId}/
    assets/
      {sha256}.{ext}           # recursos content-addressed / versionados
      uploads/{assetId}.{ext}  # recursos subidos por usuarios, sin sobrescribir
```

- `{siteId}` es un identificador opaco (`site_<uuid>` o ULID) generado por el backend y almacenado junto al dominio/tenant. Nunca contiene el hostname, el email ni datos del usuario.
- El `origin_path` de cada tenant es `/sites/{{siteId}}`; una petición a `/p/matcha/index.html` en el tenant se traduce en `s3://funnels/sites/{siteId}/p/matcha/index.html`.
- El behavior `/assets/*` usa el origen assets con el mismo `origin_path`: `/assets/{hash}.webp` → `s3://assets/sites/{siteId}/assets/{hash}.webp`.
- El backend construye todas las claves server-side; nunca acepta una clave S3 arbitraria desde el cliente.
- No se suben borradores, previews privadas, backups ni secretos a estos buckets. Solo artefactos publicados.

## Publicación y actualización

### Convenciones de nombres y caché

| Tipo | Nombre | `Cache-Control` en S3 | Política CloudFront |
| --- | --- | --- | --- |
| HTML | `index.html`, `step-N/index.html` | `public, max-age=60` | `lt-html` (TTL corto). |
| CSS/JS generados | `app.<contentHash>.css`, `runtime.<contentHash>.js` | `public, max-age=31536000, immutable` | `lt-assets`/`lt-html` según su path. |
| Imágenes de funnel | `{sha256}.{ext}` | `public, max-age=31536000, immutable` | `lt-assets`. |
| Recursos de usuario no versionados | `uploads/{assetId}.{ext}` | `public, max-age=86400` | `lt-assets`; si se reemplaza, se invalida la URL o se sube nuevo `assetId`. |

- CSS/JS propios del funnel deben tener hash de contenido para cache inmutable. Si el generador actual no lo hace, el publicador debe incluirlo en la fase de integración; no se debe prometer `immutable` con nombres estables.
- Tipos MIME permitidos: `text/html`, `text/css`, `application/javascript`, `image/png`, `image/jpeg`, `image/webp`, `image/gif`, `image/avif`, `font/woff2`, `image/x-icon`. Rechazar en uploads de usuario SVG, HTML, JS, PDF y otros tipos activos (riesgo de XSS en el mismo origen).

### Secuencia de publish (idempotente)

1. Validar precondiciones de negocio: funnel publicado, workspace propietario del funnel y del dominio/tenant; tenant desplegado y dominio activo.
2. Renderizar el snapshot y calcular hashes de assets; construir el manifiesto de claves.
3. Subir primero todos los assets referenciados por el HTML nuevo. Si un objeto con el mismo hash ya existe, se omite.
4. Subir los documentos HTML a sus rutas estables (sobrescritura atómica por objeto) con `Content-Type` y `Cache-Control` correctos.
5. Invalidar en CloudFront solo las rutas HTML modificadas (por ejemplo `/p/matcha/` y `/p/matcha/index.html`, y `/` si aplica); nunca invalidar `/*` de forma rutinaria.
6. Guardar en PostgreSQL la revisión, el manifiesto de claves y el estado de publicación (fase de backend).
7. Si falla una subida, reintentar el paso de forma idempotente; no se invalida HTML hasta que los assets y todos los HTML estén subidos.

### Actualización y consistencia

- Los assets con hash son inmutables: una versión nueva usa nombres nuevos; el HTML nuevo referencia solo assets ya subidos.
- Los HTML tienen TTL corto (60 s) y se invalidan al publicar; la ventana de inconsistencia se limita a la subida secuencial de varios HTML (cada objeto es atómico).
- Para rollback: volver a subir el HTML de la revisión anterior (sus assets siguen existiendo por retención) e invalidar las rutas HTML. No se necesita reconstruir si el snapshot está guardado.
- Limpieza: un job futuro elimina assets con hash que no referencia ninguna revisión activa tras el periodo de retención (p. ej. 30–90 días). La lifecycle de S3 solo elimina versiones noncurrent antiguas; no sustituye la limpieza lógica.

## OAC y acceso

- Un único **Origin Access Control** (`lt-prod-oac`) con `origin_access_control_origin_type = "s3"`, `signing_behavior = "always"`, `signing_protocol = "sigv4"`, asociado a ambos orígenes de la MTD.
- La política de bucket debe referenciar el ARN de la **Multi-Tenant Distribution** (no el de un tenant individual), porque los orígenes pertenecen a la plantilla. Verificar en la Fase 4 que las peticiones de todos los tenants quedan autorizadas con esa condición; si no, ajustar la condición al ARN correspondiente documentándolo (ver [`12-validation-and-runbooks.md`](12-validation-and-runbooks.md)).
- Sin listado de bucket para CloudFront, los 403 de S3 no revelan existencia de claves ajenas.

## Backend (fase posterior)

- Variables previstas: `AWS_REGION=us-east-2`, `S3_FUNNELS_BUCKET`, `S3_ASSETS_BUCKET`, `CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID`, `CLOUDFRONT_CONNECTION_GROUP_ID`, `CLOUDFRONT_ROUTING_ENDPOINT`, `CLOUDFRONT_PLATFORM_DOMAIN=levertools-sand.website`.
- El backend usa un rol IAM de publicación con `s3:PutObject`, `s3:DeleteObject`, `s3:GetObject` limitado a `arn:aws:s3:::levertools-prod-funnels-024902988681/sites/*` y `arn:aws:s3:::levertools-prod-assets-024902988681/sites/*`, más `s3:ListBucket` condicionado a prefijos propios si se necesita, y `cloudfront:CreateInvalidation` acotado a la MTD/tenants. Sin permisos de administración de buckets ni de políticas.
- **No se modifica el backend en esta etapa**: esta sección define el contrato para la fase de integración.

## Decisión: dos buckets vs uno

Se eligen dos buckets porque separa el HTML/CSS/JS generado (mutable por publicación, TTL corto) de los recursos de usuario (inmutables/versionados, TTL largo), permite lifecycle y políticas de respuesta independientes y reduce el impacto de un recurso subido maliciosamente. Un solo bucket con prefijos sería más simple, pero mezcla ciclos de vida y tipos de contenido; queda como alternativa si se quiere minimizar recursos (ver [`11-design-decisions.md`](11-design-decisions.md)).

## Actualización 2026-12-23 — estructura y backend implementados

La estructura real publicada por el backend es la raíz del sitio por `siteId` (no `p/...`):

```text
funnels bucket:
  sites/{siteId}/index.html
  sites/{siteId}/step-2/index.html
  sites/{siteId}/step-3/index.html
assets bucket:
  sites/{siteId}/assets/app.<hash>.css
  sites/{siteId}/assets/runtime.<hash>.js
```

- `siteId` es `site_fun_<uuid>` para el tenant de plataforma y `site_dom_<uuid>` para el tenant de un dominio personalizado; al publicar un funnel con dominio activo se sube el mismo sitio a ambos prefijos (el HTML lleva el canonical del host correspondiente).
- `Cache-Control`: HTML `public, max-age=60`; CSS/JS hasheados `public, max-age=31536000, immutable`. Los assets se suben antes que el HTML.
- El backend implementa el publicador con AWS SDK v3 (`PUBLISH_DRIVER=aws`): `PutObject`, `DeleteObjects`, `ListObjectsV2`, creación/actualización/eliminación de tenants e invalidaciones por tenant. `PUBLISH_DRIVER=mock` se usa en tests.
- Al republicar se invalidan solo rutas HTML del tenant y se eliminan HTML obsoletos; los assets hasheados antiguos se conservan para rollback/HTML cacheado.
- Al borrar funnel/dominio se limpia el prefijo `sites/{siteId}/` completo (objetos actuales; versiones noncurrent siguen la lifecycle de 90 días).
- La política OAC de ambos buckets permite `s3:GetObject` sobre `sites/*` con `AWS:SourceArn` de la MTD y deniega transporte no TLS; no hay acceso público directo ni ListBucket.

## Actualización 2026-12-23 — subdominios de plataforma seleccionables

- Un subdominio creado en Dominios (`domain_type=platform`) tiene su propio `siteId` (`site_dom_<uuid>`) y su propio prefijo `sites/{siteId}/`. Al asignarlo a un funnel y publicar, los archivos se suben a ese prefijo y a `site_fun_<uuid>` (tenant automático del funnel); el HTML del dominio lleva canonical `https://label.levertools-sand.website/`.
- El tenant del subdominio usa el certificado wildcard compartido de la MTD y no solicita certificado gestionado.
