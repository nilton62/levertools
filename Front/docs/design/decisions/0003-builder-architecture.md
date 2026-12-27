# ADR 0003 — Builder y editor

## Estado

Aceptado.

## Contexto

El core de Levertools es crear funnels con landing pages. El builder debe ser claro, rápido y tolerante a errores, con asistencia de IA.

## Decisión

- Layout de 3 columnas: pasos, canvas, inspector.
- Fullscreen, fuera del AppShell.
- Modelo: `Funnel → FunnelStep → Block`.
- Tipos de paso y bloque cerrados y tipados.
- Drag and drop con `@dnd-kit`; en MVP también botones arriba/abajo.
- Autosave con estado visible y reintento.
- Undo/redo sobre cambios de contenido y estructura.
- Preview desktop/tablet/mobile sin re-montar el canvas.
- Asistente IA en panel lateral, con propuesta y aplicación explícita.
- Publicación mock con URL ficticia.

## Flujo de datos

```text
Builder UI → estado local del funnel → autosave → API mock
                                  ↘ preview
                                  ↘ propuesta IA → aplicar
```

- El estado local es la fuente inmediata mientras se edita.
- Autosave persiste en mock.
- La IA no modifica el funnel hasta “Aplicar”.
- Undo guarda snapshots del funnel.

## Consecuencias

- El builder es desktop-first; móvil es preview/edición limitada.
- El modelo debe ser serializable y estable para el backend futuro.
- La IA se implementa con un generador mock determinista.
- La publicación real requerirá backend y renderer de landing.

## Referencias

- `docs/design/screens/funnel-builder.md`
- `docs/design/flows/builder.md`
- `docs/design/flows/ai-assistant.md`
- `.opencode/skills/react-best-practices/`
- `.opencode/skills/microinteractions/`
