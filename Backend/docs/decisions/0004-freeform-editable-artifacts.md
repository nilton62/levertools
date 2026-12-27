# ADR 0004 — Landing libre editable por bloques detectados

- **Estado**: aceptado
- **Fecha**: 2026-12-18
- **Área**: IA / builder / publicación
- **Relacionado**: `requirements/06-domains-integrations-ai.md`, `requirements/02-api-contract.md`, `../../Front/docs/builder/ai-generation.md`

## Contexto

El modo `PageSchema` limita la generación a 20 tipos de bloque y un máximo de bloques, lo que produce landings repetitivas y poco impactantes. El usuario quiere que la IA tenga libertad para diseñar toda la landing en HTML/CSS/JS y que el builder detecte elementos para editarlos visualmente.

Ejecutar HTML/JS generado por IA dentro del origen de la app autenticada abriría XSS/CSRF y acceso a datos de sesión.

## Decisión

- Nuevo modo `renderMode: "freeform"` por paso.
- `POST /api/ai/landing/freeform` pide a DeepSeek un artefacto `{ name, meta, html, css, js }` con anotaciones `data-lt-block`, `data-lt-id`, `data-lt-type`, `data-lt-field`, `data-lt-editable`.
- El backend valida tamaños/seguridad básica, analiza el HTML con `parse5`, completa anotaciones faltantes y extrae un `manifest` de bloques y campos editables (`text`, `image`, `link`, `video`, `form`), garantizando un `anchorId` por bloque.
- El manifiesto también incluye `palette`: colores únicos detectados en variables CSS y literales hex/rgb/hsl. El builder muestra una paleta global y guarda un parche `palette` que reemplaza los colores en todo el CSS/HTML al publicar; los roles semánticos (`Principal`, `Fondo`, `Superficie`, `Texto`) se etiquetan a partir de variables `--lt-*`, sin limitar los colores adicionales que use la IA.
- La IA diseña sus propios iconos SVG inline (sin biblioteca fija, emojis ni fuentes de iconos) para mantener diferenciación visual; el backend solo sanea el SVG (`<script>`, `on*`, `<foreignObject>`, `<style>` embebido y referencias peligrosas) y conserva los trazos originales. `iconography-system` es una skill seleccionable y forma parte de `craft-premium`; las reglas base viven en `freeform-landing-contract` y la auditoría.
- El artefacto se guarda en `landing_artifacts`; `funnel_steps` referencia `artifact_id` y guarda `artifact_patches`; `ai_generations` registra `output_format` y `artifact_id`.
- El builder renderiza el artefacto en un `iframe` con `sandbox="allow-scripts allow-forms"` (sin `allow-same-origin`). Un runtime de edición se comunica con el padre por `postMessage` para selección, edición inline y parches de texto, imagen (URL o data URL ligera), video (URL/embed), enlace/botón y acción de formulario; también edita estilos.
- Los cambios visuales se guardan como parches sobre el artefacto y el backend los valida/aplica al publicar. Las URLs de parches aceptan `https`, rutas `/`, anclas `#` y `data:image/*;base64` para imágenes; los demás esquemas se ignoran.
- Las operaciones estructurales por bloque (insertar/mejorar con IA, duplicar, mover, eliminar) materializan los parches vigentes y crean una nueva versión inmutable de `landing_artifacts` con manifiesto/paleta reanalizados; el builder actualiza el paso al nuevo `artifactId`. Así se preserva el historial, no se mutan artefactos compartidos y la IA puede generar libremente nuevas secciones HTML/CSS/JS sin un esquema fijo.
- La página pública freeform se sirve con CSP `sandbox allow-scripts allow-forms` y sin acceso a cookies de la app; el JS generado corre aislado. Un script confiable añade scroll suave para enlaces/botones con `#ancla` y formularios con `action="#ancla"`/`data-lt-scroll`; los `action` `https` redirigen/envían de forma nativa.
- Skills obligatorias en freeform: `freeform-landing-contract` y `landing-conversion-audit`; `lever-landing-composition` queda para el modo bloques.

## Alternativas

- **Meter HTML/JS en PageRenderer**: rechazado por XSS y por romper edición/export.
- **Ampliar solo bloques**: más editable, pero nunca da libertad visual total.
- **Guardar HTML final tras cada edición**: más simple, pero pierde versionado/undo y mezcla artefacto con ediciones.

## Consecuencias

### Positivas

- Diseño libre y visualmente superior sin límite de bloques.
- El builder sigue ofreciendo edición visual de bloques detectados y textos, imágenes, videos, enlaces/botones, acciones de formulario y estilos.
- Edición por IA y por inspector comparten el mismo modelo de parches.
- Aislamiento de seguridad para JS generado y validación de URLs en los parches.
- Las imágenes subidas se guardan como data URL con límite de tamaño (250 KB en el builder) por el límite JSON de 1 MB; para producción conviene un endpoint de uploads.

### Negativas / riesgos

- El editor visual libre es más complejo que el inspector por bloques; el MVP edita bloques, campos y estilos principales, no cualquier propiedad CSS.
- El HTML generado puede ser grande; hay límites de tamaño y de tokens.
- El JS generado requiere mantenimiento de CSP/sandbox y revisión de contenido.
- Publicar freeform en el mismo hostname que la app queda prohibido; para producción conviene un origen de páginas separado.
