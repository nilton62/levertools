# Funnels, builder y publicación

## Objetivo

Persistir el grafo `Funnel → FunnelStep → Block` con autosave tolerante a errores, publicar una revisión inmutable y servir páginas públicas seguras.

## Crear funnel

`POST /api/funnels` con `{ name, method }`.

| Método | Estructura inicial |
| --- | --- |
| `blank` | `landing` con hero, text y button base |
| `template` | `landing` + `opt-in` + `thank-you` |
| `ai` | `landing` + `opt-in` + `sales` + `thank-you`, o propuesta IA validada |

Reglas:

- Nombre obligatorio, 3–80 caracteres; slug generado y único por workspace.
- Estado inicial `draft`; contadores 0; fechas servidor.
- No crear duplicados por doble submit: aceptar `Idempotency-Key` y bloquear doble clic con respuesta repetida.
- Si IA falla, permitir crear desde cero; no dejar un funnel a medias. Crear en transacción.
- El funnel debe aparecer inmediatamente en `GET /funnels`.

Plantillas y defaults deben vivir en un registry backend, versionado y testeado, no dispersos en handlers.

## Editar y autosave

El frontend hace autosave con debounce de ~700 ms y envía el funnel completo por `PATCH /funnels/:id`.

Requisitos:

- Validar el grafo completo antes de persistir; si falla, `422` con `errors[]` y no guardar nada.
- Ignorar campos de solo lectura (`id`, `workspaceId`, `conversions`, `visitors`, `createdAt`).
- Recalcular `stepIds` desde `steps`; normalizar `order` y `funnelId`.
- Persistir en una transacción: steps + blocks + `updatedAt`.
- Devolver el funnel persistido; el frontend usa la respuesta para publish.
- Soportar ráfagas de autosave sin bloquear el event loop ni abrir transacciones largas.
- Un fallo de guardado no debe perder cambios en el cliente; el servidor no debe confirmar un guardado parcial.
- No usar last-write-wins ciego para acciones destructivas; para contenido, documentar la limitación y planificar `version`/ETag.

### Validación del schema

- `version = 1`; migrar documentos antiguos antes de guardar/renderizar.
- `themeId` en allowlist.
- `block.type` en registry; `variant` válido.
- Máximo 100 bloques por paso y profundidad 5 (configurable).
- Máximo 2.000 caracteres por campo de texto; URLs seguras.
- HTML enriquecido sanitizado; sin scripts/iframes/estilos libres.
- `props` y `style` validados por bloque; rechazar claves desconocidas peligrosas.
- Contenedores solo aceptan hijos; no permitir `children` en bloques hoja.

### Concurrencia

- MVP: `updatedAt` para diagnóstico; no prometer detección de conflictos si el frontend no envía versión.
- Fase 2: `version` entero + `If-Match` en PATCH; `412` si cambió.
- No permitir que dos pestañas sobrescriban silenciosamente datos críticos sin advertencia futura.

## Duplicar

`POST /api/funnels/:id/duplicate`:

- Clonar funnel, pasos y bloques con IDs nuevos.
- Nombre `${name} (copia)`; slug único (`-copia`, `-copia-2`, etc.).
- Estado `draft`; contadores 0; fechas nuevas.
- No copiar publicaciones, métricas, revisiones ni asociaciones de dominio.
- Responder 201 con el clon completo.

## Eliminar

- Soft delete con `deletedAt`; excluir de listados y páginas públicas.
- 204 idempotente.
- Revocar publicaciones/CDN; conservar 30 días para recuperación operativa y luego purgar.
- Auditar actor, funnel y conteo de leads/publicaciones afectados.
- No borrar en cascada datos de otros workspaces; constraints lo impiden.

## Publicar

`POST /api/funnels/:id/publish`.

### Preflight

- Nombre válido y al menos un paso con contenido.
- Schema válido y guardado; sin errores de autosave pendientes.
- Si `domainId` existe: dominio del workspace y `status = active`.
- Si no hay dominio: usar URL de plataforma.
- No publicar funnel archivado sin pasarlo a draft.

Errores:

- `422` con `code = preflight_failed` y lista de requisitos.
- `409 domain_not_active` o `primary_domain_required`.
- `409 save_pending` si el cliente indica cambios pendientes (futuro).

### Snapshot y URL

1. Validar y normalizar el schema.
2. Crear `funnel_publications` con `revision`, `schemaSnapshot`, `contentHash`, `publishedBy`, `publishedAt`.
3. Renderizar HTML/CSS/JS con el renderer compartido o artefacto estático; no confiar en HTML del cliente.
4. Guardar artefacto en S3/CDN si aplica.
5. Cambiar funnel a `published`; mantener `slug` estable.
6. Devolver `Funnel` con `status: "published"` y, opcionalmente, `publicUrl`.

- La URL de plataforma es `https://app.levertools.com/p/:slug`.
- Con dominio propio, `https://<hostname>/p/:slug` o ruta raíz según enrutamiento; definir una sola convención y documentarla.
- Republicar crea una nueva revisión; la URL no cambia.
- Despublicar/archivar deja de servir la página, pero conserva la revisión para auditoría.

### Render y paridad

- El HTML público debe ser equivalente al preview/export del frontend (`PageRenderer`, temas, `landing.css`, runtime vanilla).
- No incluir código del builder, estado del editor, tokens ni secretos.
- CSP estricta, sin scripts de usuario.
- Fuentes: solo las usadas; Google Fonts o woff2 local.
- Imágenes: data URLs aceptadas solo con límite; preferir uploads S3 y URLs firmadas/CDN.
- Formularios: acción al backend (`/api/public/leads`) o webhook configurado; nunca claves.

## Página pública

`GET /p/:slug` y rutas por dominio propio:

- Resolver funnel publicado por slug/dominio; si no existe o está archivado, 404.
- Servir la revisión publicada, no el draft actual.
- Cachear con ETag/`Cache-Control`; invalidar al publicar/despublicar.
- No filtrar datos del workspace, emails de miembros ni métricas internas.
- Cabeceras de seguridad y CSP.
- Formularios con CSRF no aplica a visitantes anónimos; validar origen/captcha/rate limit y honeypot.

## Leads y eventos

### Lead

`POST /api/public/leads`:

```json
{
  "funnelId": "f_...",
  "stepId": "s_...",
  "email": "lead@example.com",
  "consent": true,
  "fields": { "name": "..." },
  "website": "" // honeypot
}
```

- Validar funnel/step publicados y pertenecientes al mismo workspace.
- Email válido, consentimiento obligatorio si se almacena; no aceptar campos arbitrarios sin allowlist.
- Rate limit por IP/funnel; deduplicar por email/funnel/ventana si se define.
- Guardar lead, incrementar conversión y encolar integraciones/webhooks de forma idempotente.
- Responder 201 con ID opaco; no devolver datos de otros leads.
- PII cifrada en reposo si el proveedor lo permite; retención/borrado por workspace.

### Eventos

`POST /api/public/events`:

- `{ funnelId, stepId, type: "view" | "conversion", visitorId? }`.
- Sin PII; visitorId aleatorio y rotativo.
- Rate limit y deduplicación por ventana; agregar contadores, no guardar IP completa.
- Dashboard usa agregados; analítica avanzada queda fuera.

## Export estático

El frontend exporta una landing individual en el navegador. El backend no necesita implementarlo en MVP, pero:

- Si se publica en servidor, reutilizar el mismo schema/renderer para paridad.
- Si se acepta un ZIP subido, validar tamaño, tipos, HTML y ausencia de secretos; no ejecutar.
- No permitir que el export incluya tokens, endpoints internos o datos de otros tenants.

## Criterios de aceptación

- [ ] Crear blank/template/ai devuelve un funnel completo y recuperable.
- [ ] Autosave persiste cambios y no deja estados parciales.
- [ ] Schema inválido se rechaza con errores de campo.
- [ ] Duplicar genera IDs/slug nuevos y no copia métricas.
- [ ] Eliminar oculta el funnel y despublica.
- [ ] Publicar valida preflight, crea snapshot y URL estable.
- [ ] La página pública sirve la revisión publicada y no el draft.
- [ ] Un lead válido se guarda una sola vez y dispara integraciones idempotentes.
- [ ] Cambios de builder no rompen preview/export.

## Actualización 2026-12-23 — publicación real S3/CloudFront

- `POST /api/funnels/:id/publish` implementa el flujo completo: snapshot inmutable + render de pasos + subida a S3 + aseguramiento del Distribution Tenant + invalidación + manifiesto en `funnel_publications.published_manifest`.
- `PUBLISH_DRIVER=aws` usa `levertools-prod-funnels-024902988681` y `levertools-prod-assets-024902988681` con prefijo `sites/{siteId}/`; `PUBLISH_DRIVER=mock` mantiene un almacén en memoria para tests/desarrollo sin AWS.
- Cada funnel tiene `site_id = site_fun_<uuid>`. La URL de plataforma es `https://{slug}.levertools-sand.website` (slug global único y reservado excluido). Con dominio activo asignado, `publicUrl` es `https://www.{dominio}` y el funnel se publica además en el `site_id` del dominio.
- Rutas: `index.html` (paso 1), `step-N/index.html` (pasos siguientes). La CloudFront Function traduce `?step=N` a `/step-N/index.html`, por lo que los enlaces multipaso existentes siguen funcionando.
- `blocks`: CSS/JS propios con hash en el bucket de assets (`/assets/app.<hash>.css`, `/assets/runtime.<hash>.js`), formulario de lead con runtime hacia `PUBLIC_API_URL`, canonical y Meta Pixel.
- `freeform`: se sirve el documento materializado por el servidor con parches aplicados, endpoint Adcombo absoluto (`PUBLIC_API_URL`), `nextStepUrl` estático (`/step-N/`), canonical y Meta Pixel.
- Al republicar: se suben primero los archivos nuevos, se invalidan las rutas HTML del tenant (no assets hasheados) y se eliminan HTML obsoletos. Los assets antiguos se conservan para evitar romper HTML cacheado (limpieza futura).
- Tests de integración con `PUBLISH_DRIVER=mock` verifican archivos, tenants, invalidación y publicación en dominio. La validación real con AWS está documentada en `docs/infrastructure/18-publishing-integration-report.md`.
- La URL heredada `/p/:slug` sigue disponible como vista pública de la aplicación; la publicación estática se sirve por CloudFront.
