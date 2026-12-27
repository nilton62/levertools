# ADR 0008 — Integración de publicación estática S3 + CloudFront SaaS Manager y dominios personalizados

- **Estado**: aceptado
- **Fecha**: 2026-12-23
- **Contexto**: Fase 3A dejó lista la base AWS (buckets, OAC, MTD, connection group, función y certificado wildcard), pero el backend aún guardaba solo snapshots en PostgreSQL y los dominios usaban un flujo DNS antiguo (`TXT _levertools.<host>` + CNAME a `cname.levertools.com`).

## Decisión

1. **Publicación en S3/CloudFront desde el backend**
   - `POST /api/funnels/:id/publish` renderiza el snapshot confirmado (pasos `blocks` y `freeform`) a HTML estático y lo publica en S3 con AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/client-cloudfront`).
   - Cada funnel tiene un `site_id` opaco (`site_fun_<uuid>`), y cada dominio conectado su propio `site_id` (`site_dom_<uuid>`). Los objetos viven bajo `sites/{siteId}/...`.
   - HTML: `index.html` (paso 1) y `step-N/index.html`; CSS/JS de bloques con hash de contenido en el bucket de assets (`/assets/app.<hash>.css`, `/assets/runtime.<hash>.js`), `Cache-Control` inmutable. Freeform conserva su HTML/CSS/JS inline del artefacto.
   - El snapshot se publica en el tenant de plataforma `{slug}.levertools-sand.website` (creado/actualizado dinámicamente con `CreateDistributionTenant`/`UpdateDistributionTenant`, herencia del wildcard ACM y parámetro `siteId`). Si el funnel tiene un dominio activo asignado, se publica también en el tenant del dominio y se usa `https://www.cliente.com` como `publicUrl`.
   - Al republicar se suben primero los archivos nuevos, se invalidan por tenant las rutas HTML (`CreateInvalidationForDistributionTenant`) y se eliminan páginas HTML obsoletas. El manifiesto publicado (`funnel_publications.published_manifest`) guarda sitios, archivos y rutas para limpieza y evolución.
   - La función CloudFront `lt-path-rewrite` traduce `?step=N` a `/step-N/index.html` además de normalizar rutas, rechazar traversal y redirigir apex personalizados a `www`.

2. **Dominios personalizados con certificado gestionado por CloudFront**
   - `POST /api/domains` normaliza `midominio.com`/`www.midominio.com` a canónico `www.midominio.com` con `apex_hostname=midominio.com`. Solo se admiten apex o `www` en esta etapa; se rechazan subdominios arbitrarios y dominios de la plataforma.
   - Los registros DNS devueltos son: `CNAME www -> <routing-endpoint>`, `ALIAS @ -> <routing-endpoint>` y `TXT _cf-challenge.<apex> -> <routing-endpoint>` si `redirectApex=true`, más `TXT _levertools.<apex>` con token de propiedad. El frontend indica que los CNAME deben ser DNS-only.
   - `POST /api/domains/:id/verify` valida TXT/CNAME (y apex si aplica) con timeout y luego aprovisiona un **único** Distribution Tenant con `[www, apex]` y `ManagedCertificateRequest { ValidationTokenHost: "cloudfront" }`. No se llama a la API de ACM directamente; CloudFront gestiona emisión y renovación del certificado del tenant.
   - La función responde `301 https://www.<host><uri><query>` para el apex (excluyendo `/.well-known/*`); `www` sirve el contenido. Si el proveedor DNS no admite ALIAS/ANAME/flattening, el usuario puede crear el dominio con `redirectApex=false` y usar forwarding del registrador.
   - El estado queda `pending`/`verifying` mientras DNS, certificado y tenant se activan; `active` solo cuando el tenant está `Deployed` y todos los dominios están `active`.

3. **Datos y limpieza**
   - Migración `008_publishing_sites`: `domains.site_id/apex_hostname/redirect_apex/cf_tenant_id/error_message`; `funnels.site_id/cf_tenant_id/cf_tenant_name`; `funnel_publications.published_manifest`.
   - Índices únicos: `site_id` por funnel/dominio, `slug` global entre funnels activos (necesario para subdominios de plataforma), un funnel activo por dominio. Los slugs reservados de plataforma (`www`, `app`, `api`, `admin`, etc.) se evitan automáticamente y se rechazan si se fijan explícitamente.
   - Al borrar un funnel o dominio se deshabilitan y eliminan los tenants implicados (CloudFront exige deshabilitar antes de borrar) y se limpian los prefijos S3 correspondientes; los fallos de AWS son reintentables porque las operaciones son idempotentes.

4. **Configuración y modo local**
   - `PUBLISH_DRIVER=mock|aws`; `mock` (por defecto en desarrollo/tests) mantiene sitios/tenants en memoria y `aws` usa S3/CloudFront reales. Producción exige `PUBLISH_DRIVER=aws` y los IDs de buckets/MTD/connection group.
   - Variables: `PUBLIC_API_URL`, `AWS_REGION`, `S3_FUNNELS_BUCKET`, `S3_ASSETS_BUCKET`, `CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID`, `CLOUDFRONT_CONNECTION_GROUP_ID`, `CLOUDFRONT_ROUTING_ENDPOINT`, `CLOUDFRONT_PLATFORM_DOMAIN`.
   - En local se aceptan `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` o el fallback `ACCES_KEY`/`KEY_SECRET` de `.env`; en EC2 se usará el instance profile sin claves estáticas.
   - Las páginas estáticas usan `PUBLIC_API_URL` para leads/eventos/Adcombo y CORS abierto solo en `/api/public/*`. Con backend local HTTP, un navegador en una página HTTPS de CloudFront no puede enviar formularios al API local por mixed content; en producción se configura `PUBLIC_API_URL=https://api.levertools.com`.

## Alternativas consideradas

- **Certificado ACM propio por dominio**: más pasos y permisos ACM directos en el backend; se descartó a favor de certificados gestionados por CloudFront, alineado con el rol futuro de la EC2.
- **Tenant separado de redirección para apex**: requiere dos tenants/certificados por dominio; se optó por un tenant con ambos hostnames y la función redirigiendo el apex, con `redirectApex=false` como fallback para DNS sin ALIAS.
- **Renderizar estático en el frontend y subirlo**: rompe la fuente de verdad del servidor y depende del cliente; se renderiza en backend reutilizando el renderer de bloques y el artefacto freeform.

## Consecuencias

- El backend necesita permisos S3 sobre `sites/*` y CloudFront de tenants/invalidaciones; en local se usan las claves de arranque existentes.
- Cambiar de dominio asignado o el slug de un funnel publicado requiere volver a publicar para aplicar el cambio en CloudFront.
- Quedan pendientes de validación real con un dominio de cliente el flujo completo de certificado gestionado del tenant y la redirección apex→www; los tests de integración usan el proveedor mock y la validación real de plataforma se ejecutó con AWS.
- Los certificados gestionados creados por CloudFront no se eliminan explícitamente al borrar el tenant; AWS los retiene en la cuenta (revisar limpieza futura si aplica).

## Actualización 2026-12-23 — subdominios de plataforma explícitos

- Se añadió `domain_type` en `domains` (migración `009`) para distinguir dominios personalizados de subdominios `*.levertools-sand.website` creados desde Dominios con su propio `site_id` y Distribution Tenant (hereda wildcard ACM, sin certificado gestionado).
- El builder permite seleccionar un subdominio de plataforma, un dominio personalizado o la opción automática del slug; la publicación y limpieza usan el mismo publicador y manifiesto.
