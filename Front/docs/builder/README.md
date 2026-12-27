# Builder

Documentación específica del constructor de landing pages de Levertools.

## Objetivo

El usuario escribe un prompt, elige skills y la IA genera una landing completa. El builder actual es **AI-first**: la IA produce HTML/CSS/JS libre, el backend detecta bloques/campos editables y el builder permite editarlos visualmente en un iframe sandbox. El editor manual de bloques/dnd-kit fue retirado.

## Pipeline

```text
Prompt + skills
  → POST /api/ai/landing/freeform (backend)
  → HTML/CSS/JS analizado con parse5 → manifest de bloques/campos/anclas
  → Builder AI-first (iframe sandbox + inspector de bloques detectados)
  → artifactPatches con autosave
  → Publicación freeform con CSP sandbox y parches aplicados en servidor
```

## Regla de oro

La IA **no está limitada a un `PageSchema` fijo** en modo freeform. El HTML/CSS/JS generado nunca se inyecta en el DOM de la app: se renderiza aislado en `<iframe sandbox="allow-scripts allow-forms">` (sin `allow-same-origin`) y la página pública usa CSP `sandbox allow-scripts allow-forms`.

Los pasos antiguos basados en bloques (`renderMode: "blocks"`) quedan como legado y el builder muestra un CTA para regenerarlos con IA.

## Capacidades de edición freeform

- Vista previa fullscreen del landing con toggle Desktop/Tablet/Móvil, renderizando el artefacto con todos los parches actuales sin publicar.
- Layout full-height en desktop: canvas y paneles laterales ocupan el alto disponible sin espacio vacío inferior.
- Toolbars por bloque en el canvas: insertar sección con IA arriba/abajo, mejorar con IA, mover arriba/abajo, duplicar y eliminar; clic en la lista de bloques hace scroll al bloque.
- Selección de skills de craft en el panel IA: presets como **Craft premium** (Taste Frontend + Impeccable Craft + Design Engineering/Emil + Iconografía SVG propia) o combinación manual de hasta 4 skills.
- Iconos SVG inline originales creados por la IA en cada landing, coloreables con la paleta global.
- Paleta global: colores detectados en el CSS/HTML generado para personalizar toda la landing sin limitar el diseño de la IA.
- Textos (inspector o doble clic con edición inline).
- Imágenes: URL `https` o subida de archivo ligera (≤ 250 KB, data URL).
- Videos: reemplazo por URL `.mp4` o embed de YouTube/Vimeo.
- Enlaces y botones CTA: acción a una sección (`#ancla`) o URL externa.
- Formularios: acción de redirección (`https`) o scroll a una sección (`#ancla`).
- Estilos básicos del bloque (color, fondo, padding, radio).

## Documentos

- [Arquitectura](architecture.md) *(legado del modelo por bloques)*
- [Schema](schema.md) *(legado)*
- [Bloques](blocks.md) *(legado)*
- [Generación con IA](ai-generation.md)
- [Drag and drop](drag-and-drop.md) *(deprecado)*
- [Export estático](static-export.md)
- [Paridad y testing](parity-testing.md)
- [Changelog](changelog.md)
- [Decisiones (ADRs)](decisions/README.md)

## Decisiones

- Editor manual por bloques/dnd-kit: retirado; los pasos antiguos por bloques quedan como legado.
- El flujo activo es generación IA freeform + edición visual de bloques detectados.
- El HTML/JS generado corre aislado en sandbox; los parches los valida y aplica el backend.
- El backend es la fuente de verdad del manifiesto y de las URLs permitidas.

## Mantenimiento

Todo cambio del builder debe actualizar este directorio y registrar una entrada en [changelog.md](changelog.md). Si hay una decisión arquitectónica, crear un ADR en [decisions/](decisions/README.md). Usa la skill `builder-change-docs` como checklist.
