# Design system

Índice del sistema de diseño.

- [Tokens](tokens.md)
- [Componentes](components.md)
- [Contenido y copy](content.md)

## Reglas

- La fuente de verdad de la identidad es `DESIGN.md` (raíz) y `src/styles/theme.css`; la referencia rápida son `tokens.md`, las skills `spectacular-ui` + `frontend-design` y `microinteractions` para movimiento.
- Tailwind consume los tokens; no se hardcodean colores en componentes. La app entera usa el mundo oscuro "Consola nocturna" con oro claro como única señal; el builder/vista previa se marcan con `.darkroom`.
- La crítica visual y el detector anti-slop se ejecutan con la skill instalada `impeccable`.
- Todo componente reutilizable se documenta aquí antes de implementarse.
