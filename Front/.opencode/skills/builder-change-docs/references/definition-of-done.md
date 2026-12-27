# Definition of done — cambio de builder

Un cambio del builder está terminado solo si:

## Código

- [ ] Typecheck y build pasan.
- [ ] No hay errores de consola en el flujo tocado.
- [ ] dnd-kit actualiza el schema, no el DOM.
- [ ] El schema sigue siendo serializable y versionado.
- [ ] Los bloques desconocidos no rompen el render.

## Documentación

- [ ] `docs/builder/changelog.md` tiene una entrada.
- [ ] El documento específico está actualizado.
- [ ] `docs/design/screens/funnel-builder.md` refleja la UI actual.
- [ ] `docs/builder/schema.md` refleja tipos/migraciones.
- [ ] `docs/builder/blocks.md` refleja bloques/variantes.
- [ ] `docs/builder/ai-generation.md` refleja el contrato IA.
- [ ] `docs/builder/drag-and-drop.md` refleja dnd.
- [ ] `docs/builder/static-export.md` refleja el export.
- [ ] ADR creado si hubo decisión arquitectónica.
- [ ] Enlaces relativos verificados.

## Paridad

- [ ] Preview y export usan el mismo `PageRenderer`.
- [ ] Los estilos vienen de `landing.css` y no se duplican.
- [ ] El export no incluye código del builder ni secretos.
- [ ] Formularios, FAQ y countdown funcionan en el export si se tocaron.

## Escalabilidad

- [ ] El nuevo comportamiento está en el registry/renderer, no hardcodeado en la página.
- [ ] No se agregaron casos especiales sin documentarlos.
- [ ] Si hay deuda, queda anotada en el changelog.
