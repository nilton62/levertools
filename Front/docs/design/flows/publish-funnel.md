# Flujo: publicar funnel

Pantallas: [Builder](../screens/funnel-builder.md), [Domains](../screens/domains.md).

```mermaid
flowchart TD
  A[Publicar] --> B[Preflight]
  B --> C{¿Nombre y pasos?}
  C -- No --> D[Mostrar qué falta]
  D --> B
  C -- Sí --> E{¿Dominio?}
  E -- No --> F[Usar URL de Levertools]
  E -- Sí --> G[Elegir dominio activo]
  F --> H[Publicar mock]
  G --> H
  H --> I[Estado published + URL]
  I --> J[Copiar URL / Ver landing]
```

## Preflight

- Nombre del funnel.
- Al menos un paso con contenido.
- Dominio activo si se eligió dominio propio.
- Sin errores de guardado pendientes.

## Resultado

- Funnel `published`.
- URL mock: `https://app.levertools.com/p/<slug>`.
- Botón copiar con feedback.
- Link a preview pública.

## Estados

- **publishing**.
- **success**.
- **error**: draft conservado, mensaje y reintento.
- **blocked**: faltan requisitos, con enlaces para resolverlos.

## Reglas

- No publicar con cambios sin guardar.
- No perder el draft si falla.
- Confirmar si se republica con cambios.
- La URL pública debe ser estable.

## Criterios de aceptación

- [ ] Preflight muestra requisitos faltantes.
- [ ] Publicar cambia el estado a published.
- [ ] URL mock visible y copiable.
- [ ] Error conserva el draft.
- [ ] Se puede volver al builder.

## Actualización 2026-12-23

- El builder permite elegir dominio activo o subdominio Levertools antes de publicar; la URL resultante es `https://{slug}.levertools-sand.website` o `https://www.{dominio}`.
- Publicar guarda primero el funnel y luego llama a `POST /api/funnels/:id/publish`; los errores del backend se muestran en pantalla.
- Dominios: al agregar `midominio.com` o `www.midominio.com` se muestra el canónico `www` y registros CloudFront (CNAME www, ALIAS/TXT apex si se activa la redirección 301, TXT de verificación); verificar crea el tenant con certificado gestionado y el estado `verifying` se actualiza automáticamente.

- Subdominios de plataforma: en Domains se puede crear un subdominio de `levertools-sand.website` (por ejemplo `promo`) sin configurar DNS; en el builder aparece agrupado en **Subdominios Levertools** junto a **Dominios personalizados**, además de la opción automática `{slug}.levertools-sand.website`.
