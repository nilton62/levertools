# Arquitectura del builder

## Piezas

```text
src/render/
├── PageRenderer.tsx     # renderiza el schema en modo editor/preview/static
├── BlockRenderer.tsx    # render de bloques por tipo
├── rich-text.tsx        # texto enriquecido + sanitización
├── themes.ts            # presets de diseño
└── defaults.ts          # props iniciales

src/features/builder/
├── builder-page.tsx     # estado, autosave, undo/redo, acciones
├── tree.ts              # operaciones de árbol para bloques anidados
├── inspector.tsx        # StepFields y BlockFields
├── text-toolbar.tsx     # negrita, cursiva, tachado y color
├── floating-settings.tsx # paneles flotantes de bloque/paso
├── ai-panel.tsx         # prompt → landing
├── preview-modal.tsx    # preview con viewports
└── dnd/                 # dnd-kit, sortables, paleta y drop zones

src/export/
├── exportStatic.ts      # HTML + CSS + runtime + zip
└── runtime.js           # interacciones vanilla del export
```

## Modos del renderer

| Modo | Uso | Incluye |
| --- | --- | --- |
| `edit` | Canvas del builder | Bloques + selección + drop zones |
| `preview` | Preview del builder | Solo contenido |
| `static` | Export HTML | Solo contenido, sin React ni editor |

## Principios

- El schema es serializable y versionado.
- Los bloques son datos + render, no HTML guardado.
- `Block.props` guarda contenido; `Block.style` guarda la personalización visual.
- `section`, `columns` y `feature-grid` son contenedores con `children`.
- Las operaciones sobre bloques anidados pasan por `tree.ts`.
- El editor modifica el schema; nunca manipula el DOM directamente.
- El export usa el mismo schema y el mismo renderer.
- dnd-kit actualiza el orden del schema, no el DOM.
- Los estilos base se aplican inline y los overrides responsive con clases/CSS variables.

## Flujo de estado

```text
PageSchema (fuente de verdad)
  → PageRenderer
  → canvas / preview / export

dnd-kit → onDragEnd → commit(schema) → autosave
inspector contenido → updateBlock → commit(schema) → autosave
inspector diseño → updateBlockStyle → commit(schema) → autosave
IA → generate → validar → aplicar → commit(schema)
```

## Dependencias

- `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`
- `jszip` para empaquetar el export
- `zod` para validar el schema generado por IA

## Restricciones

- No incluir código del builder en el export.
- No permitir bloques desconocidos.
- No permitir HTML/CSS libre generado por IA.
- No usar el DOM del builder como fuente de datos.
