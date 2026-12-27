---
name: Spectacular UI
description: Dirección de arte, composición y pulido para TODA la interfaz de la app Levertools (auth, dashboard, funnels, wizard, dominios, integraciones, settings y chrome del builder). Úsala siempre que se cree, rediseñe o revise una pantalla o componente de la app; define la identidad "Consola nocturna" (grafito + oro claro + tipografía grotesca) y el protocolo de crítica visual antes de dar por terminado un cambio.
---

# Spectacular UI

Skill de dirección de arte de la app Levertools. Su trabajo es que cada pantalla se sienta **diseñada con intención** dentro de la identidad "Consola nocturna" y del sistema de tokens, no que parezca el promedio de un SaaS generado por IA.

No es una guía de tokens (eso es `frontend-design`), ni de flujos (`ui-ux-design`), ni de movimiento (`microinteractions`), ni de React (`react-best-practices`). Esta skill posee **dirección de arte, composición, jerarquía, firma visual y pulido**; las demás siguen siendo dueñas de sus reglas y aquí solo se referencian.

## Cuándo usarla

- Cualquier pantalla o componente visible de la app (`src/features/**`, `src/components/**`, `src/app/**`, `src/styles/theme.css`).
- Rediseños completos o nuevos componentes de UI.
- Antes de declarar terminado un cambio de UI (pasada de crítica obligatoria).
- NO aplica a las landings generadas por IA: su contrato vive en `Backend/content/skills/freeform-landing-contract` y sus skills de arte. La app solo les presta el marco sandbox.

## Fuentes de verdad (leer antes de tocar UI)

1. `DESIGN.md` en la raíz: tokens normativos y reglas de la identidad.
2. `docs/design/design-system/` y `docs/design/screens/<pantalla>.md`.
3. `src/styles/theme.css` y `.opencode/skills/frontend-design/SKILL.md` para tokens y clases.
4. `PRODUCT.md` para verdad de producto; no inventes métricas, clientes ni claims.

## La identidad: "Consola nocturna"

- **Negro grafito** (`rgb(8 9 8)`), paneles (`rgb(18 21 18)`), texto hueso (`rgb(244 246 238)`) y un único **oro claro** (`rgb(246 214 98)`) como señal de acción, selección y foco. Nada de cyan/violeta, gradientes, glass, glows ni halos.
- **Tipografía con energía**: Bricolage Grotesque 700 para titulares y cifras gigantes; Manrope para interfaz y cuerpo; JetBrains Mono para metadatos, slugs, URLs y datos con `tabular-nums`. Nunca serif editorial, Inter, Geist ni Space Grotesk.
- **Composición de consola**: paneles planos con borde de 1 px, radios 4/8/12 px, alto contraste, mucho aire entre secciones y grupos apretados dentro. La jerarquía se gana con escala tipográfica, color de señal y espacio, no con adornos.
- **Firma visual**: estado activo en bloque oro con texto tinta (nav, paso, toggle), KPIs con cifras grotescas de 48 px, tabla ledger oscura con nombres en Bricolage, auth con titular gigante y palabra clave en oro, canvas del builder enmarcado con marcas de corte.
- **Mundo oscuro único**: toda la app comparte los mismos tokens oscuros. `.darkroom` marca el builder y los overlays portados (`theme="darkroom"`).
- **Movimiento sobrio**: una entrada (`.rise-in`) y transiciones de 120–180 ms con ease-out. Nada de rebotes, pulsos decorativos ni marquees. Respeta `prefers-reduced-motion`.

Detalle operativo en `references/design-language.md`.

## Protocolo de rediseño de una superficie

1. **Modo y momento**: clasifica la superficie como *Operate* (dashboard, listas, wizard, settings, integraciones) o *Experience* (builder, vista previa) y decide su "momento firma" concreto antes de escribir código.
2. **Anti-referencia**: escribe en una línea qué aspecto genérico evitas (look cyan/violeta con glow, dashboard de cards idénticas, modal plano sin jerarquía, etc.).
3. **Composición**: elige el foco único de la pantalla y cómo llega el ojo (titular grotesco → dato/acción oro → detalle). Agrupa con espacio y filetes, no con cards anidadas.
4. **Construye con tokens**: solo clases semánticas (`bg-bg`, `bg-surface`, `text-text`, `text-muted`, `text-subtle`, `border-border`, `text-primary`, `bg-primary`, `text-on-primary`). Prohibido hardcodear `slate-*`, `sky-*`, `white/`, `#hex` o gradientes en la app. Excepción: el iframe de la landing y `src/styles/landing.css`.
5. **Estados**: diseña vacío, carga (skeleton o texto, sin saltos), error (mensaje en español + recuperación), éxito, disabled, hover y foco visible. Todo control interactivo se alcanza con teclado.
6. **Responsive**: verifica 390, 768, 1024 y 1440. El builder apila paneles antes de 1280 y mantiene scroll; nunca dejes una columna estirar el primer viewport.
7. **Crítica y pulido**: aplica `references/critique-checklist.md`, ejecuta `npx impeccable detect` sobre los archivos tocados y corrige los hallazgos P0–P2. Si puedes, revisa el render real con `impeccable shot`.

## Reglas duras (anti-slop)

- Prohibidos: gradientes de texto, fondos o bordes; glassmorphism decorativo; glows y halos radiales; sombras difusas en filas de cards; sombras duras desplazadas.
- Prohibido: usar el oro como decoración masiva o fondo de grandes superficies; es señal, no tinte.
- Prohibido: kicker/eyebrow en mayúsculas encima de un título; numeración decorativa de secciones (solo ordinales con información real); iconos en tiles redondeados encima de encabezados.
- Prohibido: cards dentro de cards; modales para tareas que no interrumpen.
- Prohibido: texto funcional por debajo de 11 px (objetivo 12–14 px); cuerpo por debajo de 14 px; párrafos con medida >75 ch; `outline: none` sin reemplazo.
- Prohibido: emojis o glifos Unicode como iconos; iconos fuera de lucide con trazo 1.5–2 y tamaño consistente.
- Prohibido: gris sobre fondo de color; texto con contraste <4.5:1; texto `subtle` en párrafos.
- Prohibido: animaciones decorativas en bucle, bounce/elastic y cambios de layout en hover/focus.

## Dueños de reglas (no duplicar)

| Área | Skill dueña |
|---|---|
| Tokens, tipografía, color, foco y alturas | `frontend-design` |
| IA, navegación, flujos, estados, microcopy y a11y | `ui-ux-design` |
| Duraciones, easing, reduced motion | `microinteractions` |
| Breakpoints y adaptación | `responsive-design` |
| Rendimiento y Core Web Vitals | `frontend-performance` |
| Componentes, hooks y TypeScript | `react-best-practices` |
| Seguridad de sesión, CSRF, XSS | `web-app-security` |
| Documentación de cambios del builder | `builder-change-docs` |
| Crítica y auditoría visual | `impeccable` (skill instalada en `.opencode/skills/impeccable`) |

## Definition of done

- [ ] La pantalla tiene un foco claro y un momento firma reconocible dentro de "Consola nocturna".
- [ ] No hay colores hardcodeados ni gradientes/glows/glass en la app; el builder usa `.darkroom`.
- [ ] Estados vacío, carga, error y éxito diseñados; foco visible y teclado funcionando.
- [ ] Revisada a 390 / 768 / 1024 / 1440 y con `prefers-reduced-motion`.
- [ ] `npm run typecheck` y `npm run build` pasan.
- [ ] `impeccable detect` sin hallazgos P0/P1 en los archivos tocados (o justificación escrita).
- [ ] Docs actualizadas: `DESIGN.md`, `docs/design/design-system/*`, pantalla afectada y `docs/builder/changelog.md` si toca builder.

## Referencias

- `references/design-language.md` — reglas de composición por tipo de superficie y recetas de clases.
- `references/critique-checklist.md` — checklist de crítica y prioridades de corrección.
- `references/spectacular-prompts.md` — briefs de ejemplo para pedir rediseños con esta skill.
