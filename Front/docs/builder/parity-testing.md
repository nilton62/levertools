# Paridad y testing

## Objetivo

Que el builder, el preview y el HTML exportado se vean y funcionen igual.

## Fuente de verdad

- Mismo `PageSchema`.
- Mismo registry de bloques.
- Mismos temas y clases CSS.
- Mismo `PageRenderer`.

## Tests

### Unitarios

- Validación del schema.
- Defaults por bloque.
- Migraciones.
- Utilidades de export.

### Componentes

- Render de cada bloque en `edit`, `preview` y `static`.
- Inspector actualiza props.
- Inspector **Diseño** actualiza `Block.style` (fondo, borde, sombra, tipografía, media, botón, formulario).
- Overrides responsive de tablet/móvil se aplican según el ancho del contenedor (texto, padding, fondo, borde, sombra, layout, media y botón).
- Ocultar por dispositivo se respeta en canvas, preview y export.
- Subida de imagen como data URL, caption y enlace.
- Video YouTube/Vimeo y MP4/WebM.
- Formulario con estilos de input, consentimiento y webhook.
- Tokens de marca y presets/copiar/pegar estilo.
- dnd-kit reordena pasos/bloques.
- Paleta inserta bloque.
- Contenedores vacíos aceptan drop.
- Bloques anidados se pueden mover, duplicar y eliminar.
- El export conserva la estructura de `children` y los estilos inline/variables.

### Integración

- Prompt IA → schema → builder.
- Aplicar propuesta → undo.
- Export → ZIP con archivos esperados.

### Paridad visual

- Playwright abre preview y export.
- Screenshots en 390, 820 y 1440 px.
- Animaciones desactivadas.
- Compara DOM/texto y screenshot.
- Falla con diferencias inesperadas.
- Verifica el canvas del builder en Desktop, Tablet y Móvil.
- El landing debe adaptarse por container queries, no por el viewport del navegador.

### Interacciones del export

- Formulario válido → éxito.
- Formulario inválido → error.
- FAQ abre/cierra.
- Countdown avanza.
- Responsive sin scroll horizontal.
- Teclado y foco.

## CI

- Typecheck.
- Tests de schema/bloques.
- E2E de builder.
- Visual regression de paridad.
- Build del export.

## Criterio de aceptación

- Un usuario crea una landing con prompt, la edita y exporta.
- El export abre sin servidor.
- Se ve igual que el preview.
- Las funciones de página funcionan.
- No incluye código del builder ni secretos.
