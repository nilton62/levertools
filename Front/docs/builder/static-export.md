# Export estático

## Objetivo

Generar un sitio estático con el mismo resultado visual y funcional que el builder.

## Salida

```text
export/
├── index.html
├── styles.css
├── runtime.js
├── assets/
└── schema.json
```

- Sin React.
- Sin código del builder.
- Sin secretos.
- Sin inspector, dnd-kit ni estado del editor.

## Pipeline

1. Validar el `PageSchema`.
2. Renderizar HTML con `renderToStaticMarkup` del mismo `PageRenderer`.
3. Incluir `styles.css` generado desde `src/styles/landing.css`.
4. Incluir `runtime.js` con interacciones vanilla.
5. Incluir assets locales referenciados.
6. Empaquetar con `jszip` y descargar.

## HTML

- `<!doctype html>`, `lang="es"`.
- Meta title/description del schema.
- `meta viewport`.
- Link a `styles.css`.
- Link a Google Fonts con solo las fuentes usadas por el paso y el tema.
- Script `defer` a `runtime.js`.
- Tema aplicado como variables CSS en el contenedor raíz.
- Estilos de bloque aplicados como variables/estilos inline en la raíz.

## CSS

- Solo estilos del landing.
- Tokens del tema.
- Breakpoints propios.
- Sin CSS del builder.
- Incluye el modelo de estilos de bloque: variables inline en la raíz y clases `lp-fs-tablet`, `lp-align-mobile`, `lp-hide-*`.
- Fuentes: system o Google Fonts cargadas por `<link>` según las fuentes usadas.

## JS

`runtime.js` debe ser pequeño y vanilla:

- Formularios: validación, éxito y POST al webhook si `data-lp-webhook` está definido.
- Countdown.
- Modales: `<dialog>` nativo, cierre por overlay y botón.
- FAQ: preferir `<details>` nativo.
- Navegación móvil si aplica.
- Animaciones con `prefers-reduced-motion`.
- Sin dependencias.

## Formularios

- En el export sin webhook: validar email y mostrar éxito.
- Si hay webhook: `POST` JSON con `email`, `consent` y `page`.
- En producción: `action`/webhook configurado por el usuario.
- Nunca incluir tokens o secretos en el HTML.

## Assets

- Imágenes: URL remota https o ruta pública; la subida directa requiere `/api/uploads`.
- Imágenes locales: incluir en `assets/` y reescribir URLs.
- Imágenes externas: conservar URL o descargar según configuración.
- Video: YouTube/Vimeo se renderiza como `iframe`; MP4/WebM como `<video>`.
- Fuentes: Google Fonts cargadas por `<link>` con solo las familias usadas; las locales se incluyen como `.woff2`.

## Alcance actual

- Exportar una landing individual (el paso seleccionado).
- El export del funnel completo con varios pasos queda para fase 2.

## Limitaciones

- Sin backend, los formularios no envían datos reales.
- Sin publicación real ni dominio propio todavía.
- El export se genera en el navegador con `react-dom/server` cargado dinámicamente.

## Seguridad

- Escapar texto.
- El texto enriquecido se sanitiza con DOMPurify antes de renderizar.
- Sin scripts de usuario.
- URLs allowlist.
- CSP recomendada en el hosting final.
