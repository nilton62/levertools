# Builder changelog

Registro de cambios del builder. Más reciente primero.

Formato: `docs/builder/changelog.md` y skill `builder-change-docs`.

## 2026-01-02 - Sidebar derecho del builder organizado en pestañas (Contenido / Estilo / Diseño)

- **Tipo**: design / UX
- **Resumen**: el sidebar derecho del builder freeform ya no muestra de golpe la paleta global, los campos del bloque y los estilos del bloque. Ahora tiene un control segmentado fijo (sticky) con tres pestañas accesibles (`role="tablist"`, `role="tab"`, `role="tabpanel"`): **Contenido** (por defecto; título del bloque y campos de texto, imagen, vídeo, enlace/formulario), **Estilo** (color de texto, fondo, padding y radio del bloque) y **Diseño** (paleta global de la landing con swatches, contador, copiar y restablecer). Solo se renderiza un panel a la vez. Puntos indicadores (oro) en Estilo/Diseño cuando hay cambios propios. Si el usuario está en Diseño y selecciona un bloque (lista o lienzo), vuelve automáticamente a Contenido; si está en Estilo, conserva la pestaña al cambiar de bloque. Navegación con flechas ←/→ y `tabIndex` itinerante. El contenido del sidebar hace scroll interno mientras la barra de pestañas permanece visible.
- **Código**: `src/features/builder/freeform-canvas.tsx` (`rightTab`, `rightTabRefs`, `onRightTabKeyDown`, `blockStyleOverridden`, nuevo JSX del `<aside>` derecho). Sin cambios en runtime del iframe, API, schema ni autosave.
- **Docs**: `docs/design/screens/funnel-builder.md`, `docs/builder/ai-generation.md`, `docs/builder/changelog.md`.
- **Impacto**: solo presentación del panel derecho; se conservan todos los `aria-label` de campos, paleta y acciones, y los patches `__palette__`, texto, imagen, vídeo, link/form y style.
- **Migración**: ninguna.
- **Verificación**: Playwright sobre el builder real: pestañas `["Contenido","Estilo","Diseño"]`, solo 1 `tabpanel` visible por vez, 11 swatches en Diseño, 4 campos en Estilo, campo de imagen del Hero en Contenido, `ArrowLeft` cambia Diseño→Estilo, clic en bloque desde Diseño abre Contenido y 0 errores de página; `npm run typecheck` y `npm run build` en verde.
- **ADR**: no aplica.

## 2026-01-02 - Fix: scroll de bloques detectados y mejoras IA sin desplazar el builder

- **Tipo**: bugfix / UX
- **Resumen**: al hacer clic en un bloque de **Bloques detectados** (o al recargarse el iframe tras una mejora/inserción con IA), el `scrollIntoView` ejecutado dentro del iframe sandbox propagaba el scroll a los contenedores del builder: en layout apilado (< 1280 px) desplazaba `main` cientos de píxeles o la ventana entera, ocultando la cabecera/opciones del builder y dejando una franja vacía grande; en pantallas pequeñas la ventana se desplazaba y el header desaparecía. Ahora el foco del bloque hace scroll **solo dentro del iframe** (`window.scrollTo` calculado con `getBoundingClientRect` + `pageYOffset`), nunca con `scrollIntoView`. Si el lienzo no está visible en el scroller `main` (layout < xl), el padre desplaza únicamente ese scroller hasta el panel del lienzo y después envía `lt:focus`. El contenedor raíz y `main` en xl usan `overflow-clip` para no poder ser desplazados programáticamente. El runtime de vista previa (`freeform-preview.tsx`) usa el mismo scroll local para anclas.
- **Código**: `src/features/builder/freeform-canvas.tsx` (`scrollInside`, `focusBlockInCanvas`, `canvasPanelRef`), `src/features/builder/freeform-preview.tsx` (runtime `PREVIEW_INTERACTIONS` con scroll local), `src/features/builder/builder-page.tsx` (`lg:overflow-clip`, `xl:overflow-clip`).
- **Docs**: `docs/builder/ai-generation.md`, `docs/builder/changelog.md`.
- **Impacto**: sin cambios de contrato, API, schema ni autosave. Se conserva el resaltado/selección del bloque y el scroll suave interno; se elimina el desplazamiento de `main`/ventana y el espacio vacío. En < 1024 px no se fuerza scroll de ventana (el header permanece visible).
- **Migración**: ninguna.
- **Verificación**: Playwright con el builder freeform real: 1440×900, 1180×800, 1024×768 y 900×800; tras clicar el bloque Footer, el iframe hace scroll interno (`window.scrollY` del iframe 5056/4891/4982), `window.scrollY` del builder = 0, `main.scrollTop` = 0 en xl y solo 839 (hasta el panel del lienzo) en lg, `header.top` = 0 en todos. `npm run typecheck` y `npm run build` en verde.
- **ADR**: no aplica.

## 2026-12-24 - Paleta de la landing modernizada (Consola nocturna)

- **Tipo**: design / UX
- **Resumen**: la sección **Paleta de la landing** del panel derecho del builder pasa de filas con input color pequeño a una rejilla plana de 2 columnas con swatches grandes clicables (input color nativo accesible con foco oro), etiqueta de rol, hex en JetBrains Mono `tabular`, detalle de variable o número de usos, botón de copiar hex con confirmación visual, indicador oro y reset individual cuando el color está ajustado, contador de colores en la cabecera y **Restablecer** global con icono. Estado vacío con borde discontinuo e icono lucide. Todo el chrome usa tokens semánticos (surface, elevated, border, text, muted, subtle, primary, success); solo los swatches pintan el color dinámico inline. Sin gradientes, glows ni sombras.
- **Código**: `src/features/builder/freeform-canvas.tsx`
- **Docs**: `DESIGN.md`, `docs/design/screens/funnel-builder.md`, `docs/builder/changelog.md`
- **Impacto**: solo presentación del editor de paleta; sin cambios de contrato, API, schema ni comportamiento de patches (se mantienen los patches `__palette__` y la aplicación instantánea en el iframe).
- **Migración**: ninguna.
- **Verificación**: `npm run typecheck`, `npm run build`, `impeccable detect src/features/builder/freeform-canvas.tsx` (0 anti-patterns; 1 advisory preexistente de color en el runtime inyectado del iframe).
- **ADR**: no aplica.

## 2026-12-19 — Nueva identidad "Consola nocturna" (grafito + oro claro)

- **Tipo**: design / UX
- **Resumen**: se reemplaza "Mesa de composición" (papel claro, serif editorial, bermellón) por **"Consola nocturna"**: mundo oscuro único con negro grafito (`rgb(8 9 8)`), paneles `rgb(18 21 18)`, texto hueso y **oro claro** (`rgb(246 214 98)`) como única señal de acción, selección y foco. Tipografías self-hosted nuevas: **Bricolage Grotesque** (titulares y cifras, 700, tracking `-0.03em`), **Manrope** (UI/cuerpo) y **JetBrains Mono** (datos); se eliminan Instrument Serif/Sans e IBM Plex Mono. Radios 4/8/12 px, cards planas con filetes, sin gradientes/glass/glows. Toda la app pasa a oscuro (auth split con titular gigante y palabra clave en oro, sidebar con activo oro, dashboard con KPIs de 48 px e iconos oro, tabs con subrayado oro, wizard con número de paso y selección oro). El builder `.darkroom` comparte los tokens globales, con pasos/toggles activos oro, lista de bloques con tinte oro, toolbar inyectada en el iframe en grafito + oro `#f6d662` y modales portados con `theme="darkroom"`. `Input`/`Select` pasan a fondo `elevated` con foco oro; `Button` primario oro → hover hueso; `Badge` radio 4 px; `.ink-rise` pasa a `.rise-in`. Favicon y `theme-color` actualizados.
- **Código**: `src/styles/theme.css`, `public/fonts/*` (nuevas fuentes; retiradas las anteriores), `src/components/ui/*`, `src/components/layout/*`, `src/app/App.tsx`, `src/features/auth/auth-shell.tsx`, `src/features/dashboard/dashboard-page.tsx`, `src/features/funnels/*`, `src/features/domains/domains-page.tsx`, `src/features/integrations/*`, `src/features/settings/settings-page.tsx`, `src/features/builder/builder-page.tsx`, `freeform-canvas.tsx`, `freeform-preview.tsx`, `ai-panel.tsx`, `index.html`, `public/favicon.svg`
- **Docs**: `DESIGN.md`, `PRODUCT.md`, `AGENTS.md`, `.opencode/skills/spectacular-ui/*`, `.opencode/skills/frontend-design/*`, `docs/design/README.md`, `docs/design/design-system/README.md`, `docs/design/design-system/tokens.md`, `docs/design/design-system/components.md`, `docs/design/screens/funnel-builder.md`, `docs/builder/changelog.md`
- **Impacto**: identidad visual completamente nueva en toda la app; sin cambios de contrato, API ni schema. El builder conserva funcionalidad y `theme="darkroom"` en sus modales portados. Se retiran las fuentes Instrument/IBM Plex de `public/fonts`.
- **Migración**: ninguna de datos; solo presentación y assets de fuentes.
- **Verificación**: `npm run typecheck`, `npm run build`, `impeccable detect` sobre `src` y `/login`, capturas revisadas a 1440/1024/390.
- **ADR**: no aplica.

## 2026-12-19 — Rediseño integral "Mesa de composición" + Impeccable + spectacular-ui

- **Tipo**: design / UX / tooling
- **Resumen**: se instala **Impeccable** (`.opencode/skills/impeccable` + comando `/impeccable`, telemetría desactivada) y se crea la skill **`spectacular-ui`** con referencias de lenguaje visual, crítica y briefs. Se sustituye la identidad dark cyan/violeta por "Mesa de composición": papel mineral frío (`rgb(232 235 229)`), tinta y bermellón de señal, fuentes self-hosted Instrument Serif + Instrument Sans + IBM Plex Mono, radios secos 2–4 px, cards planas con filetes, sin gradientes/glass/glows. La app entera (auth, shell, dashboard, funnels, wizard, dominios, integraciones, settings) pasa a tokens semánticos; el builder y la vista previa viven en `.darkroom` (tinta profunda + bermellón luminoso) con marcas de corte en el canvas, toolbar y paneles planos, y modales portados con `theme="darkroom"`. Se añaden `PRODUCT.md`, `DESIGN.md`, `.impeccable/config.json`, `CornerMarks`, estados de foco y animación sobria `.ink-rise` con `prefers-reduced-motion`. `modal.tsx` usa icono lucide y acepta `theme`; `ConfirmDialog` lo propaga.
- **Código**: `src/styles/theme.css`, `public/fonts/*`, `src/components/ui/*` (button, card, badge, input, modal, empty-state, skeleton, confirm-dialog, corner-marks), `src/components/layout/*`, `src/features/auth/auth-shell.tsx`, `src/features/dashboard/dashboard-page.tsx`, `src/features/funnels/*`, `src/features/domains/domains-page.tsx`, `src/features/integrations/*`, `src/features/settings/settings-page.tsx`, `src/features/builder/builder-page.tsx`, `freeform-canvas.tsx`, `freeform-preview.tsx`, `freeform-prompt-modal.tsx`, `ai-panel.tsx`, `src/app/App.tsx`
- **Docs**: `DESIGN.md`, `PRODUCT.md`, `AGENTS.md`, `.opencode/skills/spectacular-ui/*`, `.opencode/skills/frontend-design/*`, `docs/design/README.md`, `docs/design/design-system/tokens.md`, `docs/design/design-system/components.md`, `docs/design/screens/funnel-builder.md`, `docs/builder/changelog.md`
- **Impacto**: nueva identidad visual en toda la app; el builder conserva funcionalidad, contrato de API y schema (`version: 1`) sin cambios. Los modales abiertos desde el builder deben pasar `theme="darkroom"`; los componentes nuevos deben usar tokens semánticos y las fuentes locales.
- **Migración**: ninguna de datos; cambios solo de presentación y tooling. `public/fonts` añade WOFF2 (~150 KB).
- **Verificación**: `npm run typecheck`, `npm run build`, `impeccable detect` sobre archivos tocados y revisión visual con capturas en 1440/390.
- **ADR**: no aplica (sin cambio de arquitectura ni schema).

## 2026-12-19 — Wizard de creación de funnel completo con IA e integraciones

- **Tipo**: feature / AI / UX
- **Resumen**: el diálogo **Crear funnel** ahora es un wizard de 2 pasos: 1) seleccionar red CPA Adcombo + oferta, estructura (solo landing page 2 pasos o con prelanding 3 pasos) y Meta Pixel; 2) nombre opcional, prompt, objetivo/tono, **selector de skills** (Automático, bundles o hasta 4 skills con las mismas opciones del panel del builder), **landings de referencia opcionales** (hasta 5 URLs `https://` con rol General/Prelanding/Landing de ventas/Página de gracias, botón Analizar con preview de título/producto/precio/nº imágenes/warnings) y resumen de pasos; llama a `POST /api/ai/funnel` con `bundleId`/`skillIds` y `references`, muestra loading y navega al builder del funnel generado. El backend extrae contenido/imágenes de referencias con protección SSRF y las usa como fuente de producto sin limitar diseño; crea los pasos freeform, conecta el formulario Adcombo, aplica el CTA `?step=2`, guarda el Meta Pixel y publica navegación `?step=N`.
- **Código**: `src/features/funnels/create-funnel-dialog.tsx`, `src/lib/api/client.ts`, `src/lib/api/types.ts`
- **Docs**: `docs/builder/ai-generation.md`, `docs/builder/changelog.md`, `docs/design/flows/create-funnel.md`
- **Impacto**: nuevos tipos `AiFunnelRequest`/`AiFunnelResponse`, `Funnel.metaPixelId`, `FunnelReferenceInput`/`ReferencePreviewItem`, método `api.ai.referencePreview`; el wizard requiere API key + oferta Adcombo si se selecciona Adcombo (si no, permite generar landing + gracias sin CPA); enlaza a Integraciones si faltan píxeles/ofertas.
- **Verificación**: typecheck y build frontend; test backend 16/16 con funnel prelanding 3 pasos, Adcombo + Meta Pixel, preview de referencia + bloqueo SSRF y render público por pasos.

## 2026-12-19 — CRUD de píxeles en Facebook Meta

- **Tipo**: feature / integrations
- **Resumen**: la card de Facebook Meta queda solo con botón **Píxeles (N)** (sin Conectar/Desconectar) y modal para crear, editar, listar y eliminar varios IDs de píxel (`label` + `pixelId` numérico validado), con resumen en la card y rechazo de duplicados. El estado `connected/available` se deriva automáticamente de si hay píxeles.
- **Código**: `src/features/integrations/integrations-page.tsx`, `src/features/integrations/meta-modals.tsx` (nuevo), `src/lib/api/client.ts`, `src/lib/api/types.ts`
- **Docs**: `docs/design/screens/integrations.md`, `docs/design/domain-model.md`, `docs/builder/changelog.md`
- **Impacto**: `Integration.pixels?: MetaPixel[]`; métodos `metaPixels`, `createMetaPixel`, `updateMetaPixel`, `deleteMetaPixel`. La integración Meta puede tener varios píxeles sin afectar a Adcombo.
- **Verificación**: typecheck y build frontend; backend tests 15/15 con CRUD de píxeles Meta.

## 2026-12-19 — Integración Adcombo en formularios y configuración

- **Tipo**: feature / integrations
- **Resumen**: la sección Integraciones permite configurar **una API key de Adcombo** (cifrada en servidor) y gestionar **múltiples ofertas con CRUD** (offer_id, país, precio, moneda, variante, envío, policy_url, subcuentas y UTMs) desde el modal **Ofertas (N)**, además de probar conexión, cambiar API key, ver pedidos y sincronizar estados. En el builder, la acción de formulario **Adcombo** permite seleccionar qué oferta usar: el patch guarda `{ action: "/api/public/adcombo/orders", integration: "adcombo", offerId }` y el render público intercepta el envío, valida teléfono y muestra éxito/error/duplicado. La vista previa no envía pedidos reales.
- **Código**: `src/features/integrations/integrations-page.tsx`, `src/features/integrations/adcombo-modals.tsx` (nuevo), `src/features/builder/freeform-canvas.tsx`, `src/features/builder/freeform-preview.tsx`, `src/lib/api/client.ts`, `src/lib/api/types.ts`
- **Docs**: `docs/builder/ai-generation.md`, `docs/builder/changelog.md`, `docs/design/screens/integrations.md`, `docs/design/domain-model.md`
- **Impacto**: `Integration` incluye `hasApiKey` y `offers: AdcomboOffer[]`; nuevos métodos cliente `configureAdcombo` (solo API key), `create/update/delete adcomboOffers`, `testAdcombo`, `adcomboOrders`, `syncAdcomboStatus`; cada formulario freeform elige una oferta y puede generar pedidos Adcombo sin exponer la API key. Los formularios deben incluir inputs `phone` y `name` (y opcionalmente `email`, `address`).
- **Verificación**: typecheck y build frontend; backend tests 14/14 con Adcombo mockeado; build Docker y API health.

## 2026-12-19 — Builder full-height, vista previa del landing y fix del prompt IA

- **Tipo**: UX / UI / bugfix
- **Resumen**:
  - Se moderniza el builder: header con blur/gradientes, tabs de pasos con numeración, toolbar de canvas con toggle de dispositivo segmentado, paneles y tarjetas con estilos oscuros actualizados.
  - El workspace usa layout full-height en desktop (`lg:h-dvh`, `main` sin overflow y grid `xl:grid-rows-[minmax(0,1fr)]`): el canvas y los paneles laterales llenan el alto disponible y se elimina el espacio vacío inferior; los paneles laterales hacen scroll interno.
  - Nuevo botón **Vista previa** (icono de ojo) tanto en el header como en la toolbar del canvas, que abre un modal fullscreen con iframe sandbox `allow-scripts allow-forms`, toggle Desktop/Tablet/Móvil, cierre con Escape y render del artefacto actual con todos sus parches aplicados (texto, imagen, video, link, form, estilo y paleta) y runtime de scroll/anclas.
  - Fix del modal genérico `Modal`: el efecto ya no depende de `onClose` ni roba el foco en cada render; ahora usa `onCloseRef` y solo enfoca el panel si el foco no está dentro. Esto corrige el bug donde el textarea de “Mejorar sección con IA” perdía el foco tras cada carácter.
- **Código**:
  - `src/features/builder/builder-page.tsx`
  - `src/features/builder/freeform-canvas.tsx`
  - `src/features/builder/freeform-preview.tsx` (nuevo)
  - `src/components/ui/modal.tsx`
- **Docs**: `docs/builder/README.md`, `docs/builder/ai-generation.md`, `docs/builder/changelog.md`
- **Impacto**: sin cambios de contrato API/backend; la vista previa aplica parches en cliente y no publica nada. El modal IA mantiene el foco mientras se escribe el prompt.
- **Verificación**: typecheck y build del frontend; revisión de layout full-height y del flujo de vista previa.

## 2026-12-19 — Iconografía SVG propia generada por IA

- **Tipo**: feature / AI / UX
- **Resumen**: se añade la skill seleccionable **Iconografía SVG propia** (`iconography-system`) y se integra en el preset **Craft premium** (ahora 4 skills). Las landings generan iconos SVG inline originales para la marca/oferta, sin limitarse a una librería fija, y sin emojis, fuentes de iconos ni CDNs. El panel muestra la categoría “Iconografía”.
- **Código**: `src/features/builder/ai-panel.tsx`, `src/mocks/fixtures.ts`
- **Docs**: `docs/builder/ai-generation.md`, `docs/builder/README.md`, `docs/builder/changelog.md`
- **Impacto**: `GET /api/ai/skills` devuelve 10 skills y 4 bundles; `craft-premium` incluye `taste-frontend`, `impeccable-design`, `emil-design-eng` e `iconography-system`. Los iconos usan `currentColor`/`--lt-*` y se recolorean con la paleta global; el backend sanea el SVG inline sin reemplazarlo.
- **Verificación**: typecheck y build del frontend; tests backend 12/12 con iconos SVG originales, saneado de SVG peligroso y bundle craft premium.

## 2026-12-19 — Skills Taste, Impeccable y Emil en el panel IA

- **Tipo**: feature / AI / UX
- **Resumen**: el panel IA ahora ofrece el preset **Craft premium** (Taste Frontend + Impeccable Craft + Design Engineering/Emil) y las tres skills como seleccionables individuales, además de las existentes. Las cards muestran categoría y tags, y al elegir un bundle se muestra su descripción.
- **Código**: `src/features/builder/ai-panel.tsx`, `src/mocks/fixtures.ts`
- **Docs**: `docs/builder/ai-generation.md`, `docs/builder/README.md`, `docs/builder/changelog.md`
- **Impacto**: `GET /api/ai/skills` devuelve 9 skills y 4 bundles; el usuario puede seleccionar `craft-premium` o combinar hasta 4 skills; `freeform-landing-contract` y `landing-conversion-audit` siguen siempre activas. No hay cambios de contrato API ni de tipos.
- **Verificación**: typecheck y build del frontend; catálogo backend con 9 skills/4 bundles y test de generación freeform usando `craft-premium`.

## 2026-12-18 — Toolbars por bloque freeform y operaciones con IA

- **Tipo**: feature / AI / UX
- **Resumen**: cada bloque detectado en el iframe sandbox muestra una toolbar al hacer hover o seleccionarlo: `+` arriba y abajo para insertar una nueva sección con IA, icono de IA para mejorar/corregir la sección, y barra de esquina para mover arriba/abajo, duplicar y eliminar (con confirmación). Los botones `+`/IA abren un modal con prompt; las operaciones llaman a `POST /api/ai/landing/freeform/block` y actualizan el paso a la nueva versión del artefacto. Al hacer clic en un bloque de la lista "Bloques detectados" el canvas hace scroll suave y lo resalta.
- **Código**: `src/features/builder/freeform-canvas.tsx`, `src/features/builder/freeform-prompt-modal.tsx`, `src/features/builder/builder-page.tsx`, `src/lib/api/client.ts`, `src/lib/api/types.ts`
- **Docs**: `docs/builder/ai-generation.md`, `docs/builder/README.md`, `docs/builder/changelog.md`
- **Impacto**: nuevas acciones de mensaje `lt:action`/`lt:focus` dentro del iframe; el cambio de artefacto conserva la selección del bloque nuevo/duplicado cuando corresponde; el autosave guarda el nuevo `artifactId` con `artifactPatches: []`.
- **Seguridad**: las toolbars se renderizan dentro del iframe sandbox y solo se comunican por `postMessage`; el backend valida artefacto por workspace, materializa parches con validación de URLs y genera una nueva versión sin mutar la anterior.
- **Verificación**: typecheck, build y syntax check de `EDITOR_RUNTIME`; tests backend 11/11 con insert/improve/duplicate/move/delete.

## 2026-12-18 — Paleta global editable en landings freeform

- **Tipo**: feature / AI / builder
- **Resumen**: el canvas freeform muestra una sección **Paleta de la landing** con los colores detectados por el backend en el HTML/CSS generado (variables `--lt-*` y colores literales hex/rgb/hsl). Cada color tiene selector nativo, se aplica en vivo a todo el iframe (CSS y atributos de color) y se guarda como parche global `{ nodeId: "__palette__", field: "palette", value: { "#original": "#nuevo" } }`; incluye botón Restablecer. La IA sigue teniendo libertad total de diseño y color.
- **Código**: `src/features/builder/freeform-canvas.tsx`, `src/lib/api/types.ts`
- **Docs**: `docs/builder/ai-generation.md`, `docs/builder/README.md`, `docs/builder/changelog.md`
- **Impacto**: `FreeformPatchField` incluye `palette`; `FreeformManifest` incluye `palette?: FreeformPaletteColor[]` (con fallback para artefactos antiguos porque el backend enriquece el manifiesto al cargar el funnel).
- **Migración**: ninguna; artefactos sin `palette` reciben la paleta extraída en `GET /api/funnels/:id`.
- **Verificación**: typecheck y build del frontend; test de integración backend con `manifest.palette`, parche de paleta y publicación con colores reemplazados en CSS.

## 2026-12-18 — Freeform: imágenes, videos, enlaces/botones y acciones de formulario editables

- **Tipo**: feature / AI / builder
- **Resumen**: el inspector del canvas freeform ahora permite reemplazar imágenes (URL `https` o subir archivo ≤250 KB como data URL), reemplazar videos por URL (`.mp4` o embed de YouTube/Vimeo), editar enlaces y botones CTA con acción **Sección** (`#ancla`) o **URL externa**, y editar la acción de formularios para redirigir a una URL o hacer scroll a una sección. El runtime del iframe aplica parches de `video` y `form` y bloquea envíos reales en previsualización.
- **Código**: `src/features/builder/freeform-canvas.tsx`, `src/features/builder/builder-page.tsx`, `src/lib/api/types.ts`
- **Docs**: `docs/builder/ai-generation.md`, `docs/builder/README.md`, `docs/builder/changelog.md`
- **Impacto**: `FreeformPatchField` incluye `video` y `form`; `FreeformField` incluye esos kinds; `FreeformBlock` incluye `anchorId`; el autosave deja de duplicar `freeform` en el PATCH para soportar imágenes data URL dentro del límite de 1 MB.
- **Migración**: ninguna; artefactos freeform existentes sin `anchorId` usan `block.id` como fallback.
- **Verificación**: typecheck y build del frontend; tests de integración backend con parches de imagen/video/link/form, scroll y redirección externa.

## 2026-12-18 ? Builder AI-first: se retira el editor manual de bloques

- **Tipo**: refactor / AI / UX
- **Resumen**: se eliminan la paleta de bloques, drag and drop, inspector de bloques, toolbar, panel de estilos, configuraci?n flotante, preview modal y ?rbol de bloques del builder. El builder ahora solo muestra el flujo IA: pasos, generar con IA (landing libre HTML/CSS/JS), canvas editable con bloques detectados, autosave y publicar. Los pasos antiguos con bloques quedan como legado y muestran un CTA para regenerar con IA.
- **C?digo**: `src/features/builder/builder-page.tsx`, `src/features/builder/ai-panel.tsx`; eliminados `dnd/`, `inspector.tsx`, `style-panel.tsx`, `text-toolbar.tsx`, `floating-settings.tsx`, `block-toolbar.tsx`, `block-icons.tsx`, `preview-modal.tsx`, `tree.ts`.
- **Dependencias**: se retiran `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` y `react-colorful`.
- **Docs**: `README.md`, `AGENTS.md`, `docs/builder/README.md`, `docs/builder/ai-generation.md`, `docs/builder/drag-and-drop.md`, `docs/design/screens/funnel-builder.md`, `docs/builder/changelog.md`.
- **Impacto**: el ?nico modo de generar/editar una landing en el builder es IA freeform. No hay creaci?n manual de bloques.
- **Verificaci?n**: typecheck y build del frontend; bundle reducido de ~795 KB a ~556 KB.

## 2026-12-18 ? Modo landing libre con bloques editables detectados

- **Tipo**: integration / AI / builder
- **Resumen**: el asistente IA permite elegir entre ?Landing libre? (HTML/CSS/JS generado por IA y analizado por backend) y ?Bloques editables? (PageSchema cl?sico). En freeform, el builder renderiza el artefacto en iframe sandbox, lista los bloques detectados en el manifiesto y permite editar textos, im?genes, enlaces y estilos por bloque; los cambios se guardan como `artifactPatches` con autosave.
- **C?digo**: `src/features/builder/ai-panel.tsx`, `src/features/builder/freeform-canvas.tsx`, `src/features/builder/builder-page.tsx`, `src/lib/api/client.ts`, `src/lib/api/types.ts`
- **Docs**: `docs/builder/ai-generation.md`, `docs/builder/changelog.md`
- **Impacto**: los pasos pueden tener `renderMode: "freeform"`, `artifactId`, `artifactPatches` y `freeform`. La vista p?blica freeform se sirve aislada con CSP sandbox.
- **Migraci?n**: pasos existentes siguen en modo `blocks`.
- **Verificaci?n**: backend genera HTML/CSS/JS real (15 KB HTML, 11 KB CSS, 11 bloques detectados), PATCH guarda parches, publish renderiza el contenido editado con CSP sandbox; typecheck y build frontend pasan.
- **ADR**: Backend `docs/decisions/0004-freeform-editable-artifacts.md`.

## 2026-12-18 — Selector de skills para landing IA

- **Tipo**: integration / AI / UX
- **Resumen**: el asistente IA del builder consume `GET /api/ai/skills` y permite elegir un preset (Alta conversión, Editorial premium, Lead magnet) o combinar skills individuales de dirección de arte, copy y estructura. Estado “Automático” usa el bundle recomendado del backend.
- **Código**: `src/features/builder/ai-panel.tsx`, `src/lib/api/client.ts`, `src/lib/api/types.ts`, `src/mocks/fixtures.ts`, `src/mocks/handlers.ts`
- **Docs**: `docs/builder/ai-generation.md`, `README.md`, `docs/builder/changelog.md`
- **Impacto**: `POST /api/ai/landing/deepseek` envía `bundleId` o `skillIds` (máximo 4 seleccionables); el backend aplica siempre las skills obligatorias de composición y auditoría. La propuesta muestra `skillsUsed` y el plan de dirección.
- **Migración**: ninguna. Si `/api/ai/skills` falla, el panel sigue permitiendo generar en modo automático.
- **Verificación**: typecheck y build del frontend; catálogo de 5 skills + 3 bundles servido por PostgreSQL; generación DeepSeek con 5 skills aplicadas y 9 bloques.
- **ADR**: Backend `docs/decisions/0003-skill-selection.md`.

## 2026-12-12 — Generación de landing con DeepSeek

- **Tipo**: integration / AI
- **Resumen**: el asistente IA del builder usa `POST /api/ai/landing/deepseek`. La propuesta muestra el proveedor y modelo devueltos por el backend (`deepseek · deepseek-flash`). El endpoint genérico `/api/ai/landing` se mantiene para otros consumidores.
- **Código**: `src/lib/api/client.ts`, `src/lib/api/types.ts`, `src/features/builder/ai-panel.tsx`
- **Docs**: `docs/builder/ai-generation.md`, `README.md`, `docs/builder/changelog.md`
- **Impacto**: la generación de landing depende de `BUILDER_IA_DEEPSEEK` en el backend; si falta, se muestra el error del backend.
- **Migración**: ninguna.
- **Verificación**: el modal realiza `POST /api/ai/landing/deepseek`, recibe 200 con 11 bloques y muestra `Motor: deepseek · deepseek-flash`; sin errores de consola.
- **ADR**: no aplica.

## 2026-12-12 — Conexión con el backend real

- **Tipo**: integration / auth / data
- **Resumen**:
  - Vite proxy `/api` → `http://localhost:3000` para desarrollo same-origin.
  - Cliente API con `credentials: "include"`, CSRF en memoria, `X-CSRF-Token` en mutaciones y manejo de `message`/`code`/`requestId`.
  - Boot de sesión con `GET /auth/me` + `GET /auth/csrf`.
  - Login, registro, logout y restauración de sesión reales con cookie `HttpOnly`.
  - Recuperación y reset de contraseña conectados; cambio de contraseña y cierre de sesiones en Settings.
  - MSW deja de iniciarse; los fixtures quedan como legado.
  - Dominios consumen `dnsRecords` reales del backend.
  - La subida de imagen por data URL se retira; por ahora se usa URL remota hasta que exista `/api/uploads`.
- **Código**:
  - `vite.config.ts`
  - `src/lib/api/client.ts`
  - `src/lib/api/types.ts`
  - `src/features/auth/auth-context.tsx`
  - `src/features/auth/protected-route.tsx`
  - `src/features/auth/login-page.tsx`
  - `src/features/auth/register-page.tsx`
  - `src/features/auth/forgot-password-page.tsx`
  - `src/features/auth/reset-password-page.tsx`
  - `src/features/settings/settings-page.tsx`
  - `src/features/domains/domains-page.tsx`
  - `src/features/builder/inspector.tsx`
  - `src/components/layout/sidebar.tsx`
  - `src/app/App.tsx`
  - `src/main.tsx`
- **Docs**: `README.md`, `AGENTS.md`, `docs/design/domain-model.md`, `docs/design/information-architecture.md`, `docs/design/README.md`, `docs/builder/README.md`, `docs/builder/ai-generation.md`, `docs/builder/blocks.md`, `docs/builder/static-export.md`
- **Impacto**: la app requiere el backend en `localhost:3000`; la sesión real sustituye al mock de `sessionStorage`. En producción se puede definir `VITE_API_URL` o servir API y SPA en el mismo origen.
- **Migración**: ninguna de datos; el usuario debe iniciar sesión de nuevo.
- **Verificación**:
  - Login demo, dashboard y funnels desde PostgreSQL.
  - Editar el nombre de un funnel y recargar: se conserva.
  - `PATCH /api/funnels/:id` envía `X-CSRF-Token`.
  - Logout 204, login de nuevo y restauración de sesión tras reload.
  - No se usa `lever.mock-user`.
  - Typecheck y build pasan.
- **Pendiente**: `/api/uploads`, publicación estática/CDN, OAuth real y tests/CI.

## 2026-12-12 — Asistente IA como modal centrado

- **Tipo**: design / builder
- **Resumen**: el asistente IA deja de ser un drawer lateral y pasa a un modal centrado con overlay, ancho máximo de 672 px y altura máxima de 85 dvh. Incluye cierre con Escape, overlay y botón X, y autofoco en el prompt.
- **Código**: `src/features/builder/ai-panel.tsx`, `src/features/builder/builder-page.tsx`
- **Docs**: `docs/design/screens/funnel-builder.md`, `docs/builder/changelog.md`
- **Impacto**: “Generar con IA” y el botón “IA” del topbar abren el modal centrado; no cambia el flujo de generación ni la confirmación.
- **Migración**: ninguna.
- **Verificación**: el modal se centra en desktop y móvil; el overlay y Escape cierran; el prompt recibe foco; aplicar/regenerar siguen funcionando.
- **ADR**: no aplica.

## 2026-12-12 — Gap mínimo en secciones y columnas

- **Tipo**: fix / design
- **Resumen**: el gap por defecto de `.lp-block-slot` y `.lp-grid` baja de 16 px a 4 px. El grid fijo móvil también usa 4 px. El control de Gap del panel muestra 4 como placeholder y permite subirlo si el usuario lo necesita.
- **Código**: `src/styles/landing.css`, `src/features/builder/style-panel.tsx`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/changelog.md`
- **Impacto**: los bloques dentro de secciones/columnas/grid quedan casi pegados; el espacio solo se añade si el usuario configura un gap mayor.
- **Migración**: ninguna; los contenedores con gap personalizado guardado conservan su valor.
- **Verificación**: secciones, columnas y grid usan 4 px; el grid móvil también; el panel permite aumentar el gap.
- **ADR**: no aplica.

## 2026-12-12 — Espaciado inteligente por bloque

- **Tipo**: fix / design
- **Resumen**: se reduce el espacio vertical de los bloques de contenido y contenedores para que solo las secciones tengan una separación notoria. `.lp-section--tight` pasa de 32 a 16 px; `columns` y `feature-grid` pasan a 0 de padding; las secciones automáticas que envuelven bloques sueltos usan 16 px verticales. En móvil, la regla de 40 px solo aplica a secciones completas.
- **Código**: `src/styles/landing.css`, `src/render/block-spacing.ts`, `src/features/builder/builder-page.tsx`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/changelog.md`
- **Impacto**: menos aire entre bloques de contenido; las secciones conservan 56 px y siguen marcando la separación principal. Los bloques con padding personalizado no cambian.
- **Migración**: ninguna; los valores guardados en props prevalecen.
- **Verificación**: párrafo, título, imagen y botón usan 16 px verticales; columns/grid no añaden padding; la sección mantiene 56 px; el auto-wrap usa 16 px; móvil no fuerza 40 px en bloques tight.
- **ADR**: no aplica.

## 2026-12-12 — El bloque párrafo ocupa el ancho del contenedor

- **Tipo**: fix / layout
- **Resumen**: se elimina el límite `max-width: 60ch` de `.lp-text--center`. El párrafo ahora ocupa el 100% del ancho del contenedor padre; la alineación del texto se sigue controlando con la toolbar.
- **Código**: `src/styles/landing.css`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/changelog.md`
- **Impacto**: el bloque de texto deja de tener un ancho fijo aproximado a 60 caracteres; fondos, bordes y padding del bloque cubren todo el ancho disponible.
- **Migración**: ninguna.
- **Verificación**: el párrafo ocupa el ancho del `.lp-container` del paso; la alineación izquierda/centro/derecha sigue funcionando; preview y export conservan el comportamiento.
- **ADR**: no aplica.

## 2026-12-12 — Fase 5: formularios, media real, botones, tokens y responsive extendido

- **Tipo**: feature / builder / export
- **Resumen**:
  - Formularios: estilos de input/label/placeholder/altura, mensajes de éxito/error, layout stacked/inline, consentimiento y webhook opcional.
  - Imagen: subida como data URL, URL remota, caption y enlace.
  - Video: embed de YouTube/Vimeo o MP4/WebM con poster.
  - Botón: alineación, padding, icono, hover y target/rel.
  - Tokens de marca por paso.
  - Presets (Panel, Outline, Destacado), limpiar, copiar y pegar estilo.
  - Responsive extendido: padding, fondo, borde, sombra, gap, columnas, dirección, aspect ratio, botón full width, tipografía y visibilidad.
- **Código**:
  - `src/lib/api/types.ts`
  - `src/render/block-style.ts`
  - `src/render/block-renderer.tsx`
  - `src/render/page-renderer.tsx`
  - `src/features/builder/style-panel.tsx`
  - `src/features/builder/floating-settings.tsx`
  - `src/features/builder/inspector.tsx`
  - `src/features/builder/builder-page.tsx`
  - `src/export/runtime.js`
  - `src/styles/landing.css`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/schema.md`, `docs/builder/static-export.md`, `docs/design/domain-model.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**:
  - `BlockStyle` añade `form` y grupos responsive extendidos.
  - `FunnelStep.tokens` sobrescribe tokens del tema.
  - El export incluye data URLs, iframes/video, clases responsive y `runtime.js` con POST al webhook.
- **Migración**: ninguna; `form`, `tokens` y los grupos responsive son opcionales.
- **Verificación**:
  - Formulario: `lp-form-inline`, input `#202020`, radio 6, altura 52, webhook y consentimiento.
  - Imagen: `src` data URL y caption.
  - Video: iframe `youtube.com/embed/dQw4w9WgXcQ`.
  - Botón: alineación izquierda, icono, padding 8/18 y hover `#ff0000`.
  - Tokens: `--lp-primary: #ff00aa`, `--lp-bg: #101010`.
  - Responsive tablet: padding 70, fondo `#220022`, radio 24, botón full width.
  - Export: webhook, data URL, iframe, token, clases responsive, CSS de form/hover y runtime con webhook.
- **Pendiente**: tests/CI permanentes, biblioteca de medios con backend, drag de imágenes, y más presets de diseño.

## 2026-12-11 — Modelo de estilos por bloque (Fase 0–4)

- **Tipo**: feature / schema / design
- **Resumen**: se añade `Block.style` con fondo, borde, efectos, layout, tipografía por campo, media, botón, responsive y avanzado. El panel de configuración se divide en **Contenido** y **Diseño**. Los estilos base se aplican inline y los overrides responsive con clases/CSS variables (`lp-fs-tablet`, `lp-align-mobile`, `lp-hide-*`). Los 10 bloques básicos (`section`, `columns`, `feature-grid`, `headline`, `text`, `link`, `image`, `video`, `button`, `form`) usan el modelo. La toolbar de bloque pasa a la esquina superior interna para no chocar con el header del paso.
- **Código**:
  - `src/lib/api/types.ts` (`Block.style`, tipos de estilo)
  - `src/render/block-style.ts`
  - `src/render/block-renderer.tsx`
  - `src/render/rich-text.tsx`
  - `src/features/builder/style-panel.tsx`
  - `src/features/builder/floating-settings.tsx`
  - `src/features/builder/inspector.tsx`
  - `src/features/builder/builder-page.tsx`
  - `src/features/builder/block-toolbar.tsx`
  - `src/styles/landing.css`
- **Docs**: `docs/builder/schema.md`, `docs/builder/blocks.md`, `docs/builder/architecture.md`, `docs/builder/static-export.md`, `docs/builder/parity-testing.md`, `docs/design/domain-model.md`, `docs/design/screens/funnel-builder.md`, `docs/builder/decisions/0004-block-style-model.md`
- **Impacto**:
  - `style` es opcional y retrocompatible; los bloques sin estilo mantienen su apariencia.
  - El contenido sigue en `props`; el espaciado sigue en props en esta fase.
  - `layout.direction` y `layout.columns` tienen prioridad sobre `props.direction` y `variant`.
  - El export conserva estilos inline, variables y clases responsive.
- **Migración**: ninguna obligatoria; los bloques existentes se resuelven con legado + defaults.
- **Verificación**:
  - Titular: fondo `#123456`, borde 2 px, radio 12, sombra md, peso 700, color rojo, ancla `hero-title`.
  - Responsive: tablet 64 px y alineación derecha; desktop vuelve a 40/centro; ocultar en móvil deja `display:none`.
  - Botón: variante ghost, tamaño lg, ancho completo y color de texto.
  - Imagen: aspect ratio 1:1, radio 20 y overlay.
  - Export: fondo, radio, sombra, `lp-fs-tablet`, `lp-button--ghost`, `width:100%` y CSS de hide.
  - Sin errores de consola; typecheck y build pasan.
- **Pendiente**: migrar espaciado a `style.spacing`, tokens de marca editables, presets/copiar estilo, hover/animaciones y overrides responsive de fondo/borde.

## 2026-12-11 — Paleta reducida: sin hero, card, modal ni conversión/social

- **Tipo**: design / builder
- **Resumen**: se eliminan de la paleta los bloques `hero`, `card`, `modal` y todo el grupo **Conversión y social** (`pricing`, `testimonial`, `logo-cloud`, `faq`, `countdown`, `cta`, `footer`). La paleta queda en Secciones, Texto, Media y enlaces y Acciones (`button`, `form`). Los bloques existentes y el renderizado siguen disponibles.
- **Código**: `src/features/builder/builder-page.tsx`
- **Docs**: `docs/builder/blocks.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: solo cambia la paleta; no se eliminan tipos, schema, renderer ni contenido existente.
- **Migración**: ninguna.
- **Verificación**: la paleta muestra 4 grupos y no incluye hero, card, modal ni los bloques de conversión/social; los bloques ya colocados siguen renderizando.
- **ADR**: no aplica.

## 2026-12-11 — Subrayado y enlaces en la toolbar de texto

- **Tipo**: feature / editor
- **Resumen**: la toolbar de texto añade subrayado (solo el rango seleccionado) y un editor de enlaces con URL, “abrir en nueva pestaña”, edición y eliminación. El enlace se aplica solo al texto seleccionado, normaliza `https://` y no aparece en etiquetas de botones ni dentro de otro enlace.
- **Código**: `src/render/rich-text.tsx`, `src/features/builder/text-toolbar.tsx`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/schema.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: el HTML enriquecido acepta `a` con `href`, `target`, `rel` y `title`. Los enlaces se sanitizan con DOMPurify y se conservan en preview/export.
- **Migración**: ninguna.
- **Verificación**: subrayar 6 caracteres solo afecta a esos caracteres; enlace parcial a “example.com” genera `https://example.com` con `target="_blank"` y `rel`; al reseleccionar se precargan URL y pestaña; “Quitar” deshace el enlace; en botones no aparece la opción de enlace; el export conserva `<u>` y el `<a>`.
- **ADR**: no aplica.

## 2026-12-11 — El tamaño de texto se aplica a todo el bloque de texto

- **Tipo**: fix / UX
- **Resumen**: el selector de tamaño de la toolbar de texto ya no envuelve solo el rango seleccionado. Ahora aplica `font-size` al campo de texto completo y lo guarda en el prop `${campo}Size`. El valor se muestra en la toolbar y se conserva al salir de edición y en el export.
- **Código**: `src/render/rich-text.tsx`, `src/render/block-renderer.tsx`, `src/features/builder/text-toolbar.tsx`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/schema.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: nuevos props opcionales `titleSize`, `textSize`, `subtitleSize`, etc.; el HTML enriquecido ya no necesita spans de tamaño para el nuevo control.
- **Migración**: ninguna; los spans con `font-size` existentes siguen renderizándose.
- **Verificación**: seleccionar 6 caracteres de un párrafo y elegir 40 px aplica 40 px a todo el párrafo; el export pone `style="font-size:40px"` en el `<p>`.
- **ADR**: no aplica.

## 2026-12-11 — Selector H1–H5 movido a la toolbar de texto

- **Tipo**: fix / UX
- **Resumen**: el selector de nivel `H1`–`H5` del bloque `headline` pasa de la toolbar de bloque a la toolbar de texto, junto al tamaño de letra. Se muestra al seleccionar texto del título, cambia la etiqueta y la escala, conserva el contenido y cierra la toolbar para evitar una selección obsoleta.
- **Código**: `src/render/rich-text.tsx`, `src/render/block-renderer.tsx`, `src/features/builder/text-toolbar.tsx`, `src/features/builder/block-toolbar.tsx`, `src/features/builder/builder-page.tsx`
- **Docs**: `docs/builder/blocks.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: la toolbar de bloque vuelve a ser solo de iconos; el nivel se cambia en la toolbar de texto. Sin cambios de schema.
- **Migración**: ninguna.
- **Verificación**: la toolbar de bloque no muestra nivel; al seleccionar el título aparece H1–H5 con el valor actual; H2→H1 conserva el texto y usa 54.4 px; H1→H5 conserva el texto y usa 21.6 px.
- **ADR**: no aplica.

## 2026-12-11 — Tipografía del paso, tamaño de texto y niveles de título

- **Tipo**: feature / builder
- **Resumen**: la configuración del paso incluye tipografía de todo el canvas (`FunnelStep.fontFamily`), con prioridad para la fuente de cada bloque. La toolbar de texto añade un selector de tamaño (10–72 px) que se aplica al rango seleccionado. El bloque `headline` añade en su toolbar un selector `H1`–`H5` (`props.level`) con escala visual propia. El header del paso queda por encima de las toolbars de bloque para que el engranaje sea clicable.
- **Código**: `src/lib/api/types.ts`, `src/render/page-renderer.tsx`, `src/render/block-renderer.tsx`, `src/render/rich-text.tsx`, `src/features/builder/inspector.tsx`, `src/features/builder/text-toolbar.tsx`, `src/features/builder/block-toolbar.tsx`, `src/features/builder/builder-page.tsx`, `src/export/export-static.ts`, `src/styles/landing.css`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/schema.md`, `docs/design/domain-model.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: nuevos `FunnelStep.fontFamily` y `props.level`; el tamaño de texto viaja como `font-size` inline. Sin cambios de schema version.
- **Migración**: ninguna; sin `level` se usa `h2` y sin fuentes se usa el tema.
- **Verificación**: paso con Merriweather afecta a título y texto; tamaño 40 px aplica al rango y se exporta; headline cambia de `h2` (40 px) a `h1` (54.4 px) y `h5` (21.6 px) conservando el texto; el export carga Merriweather + Inter.
- **ADR**: no aplica.

## 2026-12-11 — Selector de tipografía con 45 Google Fonts

- **Tipo**: feature / design
- **Resumen**: la configuración de bloques con texto incluye un selector **Tipografía** con 45 fuentes de Google Fonts agrupadas en Sans, Serif, Display y Script. Se guarda en `props.fontFamily` y se aplica en la raíz del bloque con `font-family` y `--lp-heading-font`, afectando a títulos y textos. El builder carga todas las fuentes; el export genera un `<link>` solo con las usadas por el paso y el tema.
- **Código**: `src/render/fonts.ts`, `src/render/block-renderer.tsx`, `src/features/builder/inspector.tsx`, `src/features/builder/floating-settings.tsx`, `src/main.tsx`, `src/export/export-static.ts`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/schema.md`, `docs/builder/static-export.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: nuevo prop opcional `fontFamily`; sin cambios de schema version. El export ya no depende solo de las fuentes del tema.
- **Migración**: ninguna; sin `fontFamily` se mantiene la tipografía del tema.
- **Verificación**: el selector muestra 45 fuentes en 4 grupos; aplicar Playfair Display cambia el título y `--lp-heading-font`; el export incluye `Inter` y `Playfair Display` y no carga el catálogo completo.
- **ADR**: no aplica.

## 2026-12-11 — Fix: soltar fuera de un bloque ya no lo inserta en el primer contenedor

- **Tipo**: fix / drag and drop
- **Resumen**: la collision detection prioriza los bloques, luego los contenedores, luego el canvas. Si el puntero no está sobre ninguno de ellos, el drop de bloque/paleta se cancela en vez de usar `closestCenter` (que elegía el primer bloque, columna o sección). Además, soltar un bloque que no es `section` fuera de un contenedor crea una **nueva sección** en la posición del drop; ya no se reutiliza la última sección. Lo mismo aplica al mover un bloque existente.
- **Código**: `src/features/builder/builder-page.tsx`
- **Docs**: `docs/builder/drag-and-drop.md`, `docs/builder/blocks.md`, `docs/builder/schema.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: los drops dentro de `section`, `columns` o `feature-grid` siguen funcionando; los drops fuera crean una sección nueva o se cancelan. Sin cambios de schema.
- **Migración**: ninguna.
- **Verificación**: soltar un botón en la zona “Suelta un bloque aquí” crea una sección nueva al final con 1 hijo y no modifica la sección existente; mover el footer fuera lo envuelve en una sección nueva; soltar una card sobre un heading de sección sigue insertándola dentro de esa sección.
- **ADR**: no aplica.

## 2026-12-11 — La toolbar de texto refleja la alineación por defecto del bloque

- **Tipo**: fix / UX
- **Resumen**: al seleccionar texto, la toolbar calcula la alineación efectiva con `getComputedStyle` en lugar de leer solo el estilo inline. Así el botón activo coincide con la alineación real del bloque: centrada en títulos, textos, testimonios y CTA; izquierda en cards y footer.
- **Código**: `src/render/rich-text.tsx`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/schema.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: sin cambios de schema; solo cambia el estado visual inicial de la toolbar.
- **Migración**: ninguna.
- **Verificación**: título del hero, heading de sección, texto, testimonio → toolbar en “Centrar”; card y footer → “Alinear a la izquierda”; sin errores de consola.
- **ADR**: no aplica.

## 2026-12-11 — Espaciado en todos los bloques y alineación de texto

- **Tipo**: feature / builder
- **Resumen**: todos los bloques tienen margen y padding por lado (arriba, derecha, abajo, izquierda) en su panel de configuración. Los valores se guardan como props y se aplican inline en la raíz del bloque con la clase `lp-spaced`; los defaults de la UI viven en `src/render/block-spacing.ts`. La toolbar de texto añade alineación izquierda/centro/derecha, guardada en `${campo}Align` y aplicada como `text-align` inline.
- **Código**: `src/render/block-spacing.ts`, `src/render/block-renderer.tsx`, `src/render/rich-text.tsx`, `src/features/builder/inspector.tsx`, `src/features/builder/floating-settings.tsx`, `src/features/builder/text-toolbar.tsx`, `src/styles/landing.css`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/schema.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: nuevos props opcionales de espaciado y alineación; sin cambios de schema version. Los bloques sin valores conservan el CSS del tema.
- **Migración**: ninguna.
- **Verificación**: cambiar margen/padding en un titular aplica `lp-spaced` y los estilos inline; alinear un párrafo a la derecha persiste al salir de edición; el HTML exportado contiene `text-align:right` y los estilos de espaciado.
- **ADR**: no aplica.

## 2026-12-11 — Los bloques se insertan dentro de una sección automáticamente

- **Tipo**: feature / builder
- **Resumen**: cualquier bloque que no sea `section` que se suelte en la raíz del paso se inserta dentro de la última sección. Si el paso no tiene secciones, se crea una sección automáticamente para envolver el bloque. El canvas vacío ahora es un drop zone, y también se cubre el botón “+” de la paleta.
- **Código**: `src/features/builder/builder-page.tsx`, `src/features/builder/dnd/sortable.tsx`
- **Docs**: `docs/builder/drag-and-drop.md`, `docs/builder/blocks.md`, `docs/builder/schema.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: los bloques nuevos no quedan en la raíz; las secciones siguen siendo el único bloque raíz que se crea explícitamente. Sin cambios de schema.
- **Migración**: ninguna; los bloques raíz existentes se mantienen.
- **Verificación**: limpiar el paso, arrastrar “Título” al canvas vacío → se crea 1 sección con 1 hijo; soltar “Párrafo” fuera de la sección → 2 hijos; añadir “Botón” con “+” → 3 hijos; sin errores de consola.
- **ADR**: no aplica.

## 2026-12-11 — El bloque grid mantiene sus columnas en móvil

- **Tipo**: fix / responsive
- **Resumen**: `feature-grid` usa `lp-grid--fixed`, que aplica las plantillas de 2/3 columnas en todos los anchos y no colapsa a una columna en tablet o móvil. En pantallas ≤640px reduce el gap a 10px y el padding de las cards a 16px. `columns` sigue colapsando por container query.
- **Código**: `src/render/block-renderer.tsx`, `src/styles/landing.css`
- **Docs**: `docs/builder/blocks.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: el grid conserva su dirección horizontal en cualquier viewport; sin cambios de schema.
- **Migración**: ninguna.
- **Verificación**: en canvas de 390px, grid--3 renderiza 3 columnas de ~122px y grid--2 dos de ~189px; el grid sin `fixed` sigue en 1 columna.
- **ADR**: no aplica.

## 2026-12-11 — Limpiar canvas desde el topbar

- **Tipo**: feature
- **Resumen**: se agrega el menú **Limpiar** en el topbar del builder con dos alcances: “Limpiar este paso” y “Limpiar todo el funnel”. Ambos piden confirmación, vacían los `blocks` y respetan el historial de undo/redo. Los pasos, su nombre, tema y ancho se mantienen.
- **Código**: `src/features/builder/builder-page.tsx`
- **Docs**: `docs/design/screens/funnel-builder.md`
- **Impacto**: no cambia el schema; solo vacía arrays de bloques.
- **Migración**: ninguna.
- **Verificación**: limpiar el paso deja 0 bloques y muestra el estado vacío; undo restaura 8; limpiar todo el funnel deja 0; undo restaura 8; sin errores de consola.
- **ADR**: no aplica.

## 2026-12-11 — Margen, padding y dirección en contenedores

- **Tipo**: feature / design
- **Resumen**: `section`, `columns` y `feature-grid` aceptan margen y padding por lado (arriba, derecha, abajo, izquierda) y dirección del contenido. `section` usa `horizontal` por defecto; `columns` y `feature-grid` usan `vertical` por defecto. Los valores viven en `props` y el renderer los aplica como estilos inline; los defaults están en `src/render/container-defaults.ts`.
- **Código**: `src/render/container-defaults.ts`, `src/render/block-renderer.tsx`, `src/features/builder/inspector.tsx`, `src/features/builder/builder-page.tsx`, `src/styles/landing.css`, `src/mocks/fixtures.ts`, `src/mocks/handlers.ts`
- **Docs**: `docs/builder/schema.md`, `docs/builder/blocks.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: nuevos props opcionales de contenedor; sin cambios de schema version. El fixture y el mock de IA fijan `direction: "vertical"` en sus secciones y `horizontal` en sus columnas para conservar el layout.
- **Migración**: ninguna; los bloques sin props usan el default de su tipo.
- **Verificación**: sección nueva muestra `horizontal` y columnas/grid nuevos muestran `vertical`; cambiar a horizontal/vertical actualiza el layout.
- **ADR**: no aplica.

## 2026-12-11 — Bloques full-width sin márgenes externos

- **Tipo**: design / fix
- **Resumen**: se elimina el contenedor externo del renderer. Cada bloque ocupa todo el ancho del canvas; el ancho máximo y el padding se aplican dentro con `.lp-container`. Los contenedores anidados resetean el contenedor interno para evitar márgenes duplicados.
- **Código**: `src/render/page-renderer.tsx`, `src/render/block-renderer.tsx`, `src/styles/landing.css`
- **Docs**: `docs/design/screens/funnel-builder.md`, `docs/builder/blocks.md`
- **Impacto**: se eliminan los márgenes laterales grandes; los fondos de hero/secciones llegan a los bordes.
- **Migración**: ninguna.
- **Verificación**: frame 1112px; hero y secciones top-level 1110px; contenido interno 1020px; sin errores de consola.
- **ADR**: no aplica.

## 2026-12-11 — Selector completo de color, gradiente y sombra

- **Tipo**: feature / design
- **Resumen**: el selector de color de la toolbar de texto pasa a un popover con tabs: Color sólido, Gradiente y Sombra. Color y gradiente usan `react-colorful`; el gradiente incluye dos stops y ángulo; la sombra incluye color, offsets y blur.
- **Código**: `src/features/builder/text-toolbar.tsx`, `src/render/rich-text.tsx`, `package.json` (`react-colorful`)
- **Docs**: `docs/builder/schema.md`, `docs/builder/blocks.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: los textos pueden guardar HTML con color, gradiente y text-shadow. Sin cambios de schema version.
- **Migración**: ninguna.
- **Verificación**: aplicar gradiente y sombra a una selección, exportar y comprobar `linear-gradient`, `background-clip` y `text-shadow` en el HTML.
- **ADR**: no aplica.

## 2026-12-10 — Edición directa de textos y toolbar de formato

- **Tipo**: feature / design
- **Resumen**: los textos se editan con doble clic. Al seleccionar un rango aparece una toolbar inferior con negrita, cursiva, tachado y color. El HTML se sanitiza y se conserva en preview/export.
- **Código**: `src/render/rich-text.tsx`, `src/render/block-renderer.tsx`, `src/render/page-renderer.tsx`, `src/features/builder/text-toolbar.tsx`, `src/features/builder/dnd/sortable.tsx`, `src/features/builder/builder-page.tsx`
- **Docs**: `docs/builder/schema.md`, `docs/builder/blocks.md`, `docs/builder/architecture.md`, `docs/builder/static-export.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: los props de texto pueden contener HTML sanitizado. Sin cambios de schema version.
- **Migración**: ninguna; el texto plano sigue funcionando.
- **Verificación**: edición de título, toolbar de formato, negrita aplicada al rango, export con HTML enriquecido; sin errores de consola.
- **ADR**: no aplica.

## 2026-12-10 — Eliminado inspector lateral y autocierre del panel flotante

- **Tipo**: refactor / design
- **Resumen**: se elimina el inspector lateral fijo. La configuración de bloques vive solo en el panel flotante. Si se abre la configuración de un bloque y el usuario selecciona otro, el panel se cierra. La configuración del paso se abre con un engranaje en el canvas.
- **Código**: `src/features/builder/builder-page.tsx`, `src/features/builder/inspector.tsx`, `src/features/builder/floating-settings.tsx`, `src/features/builder/block-toolbar.tsx`, `src/features/builder/dnd/sortable.tsx`
- **Docs**: `docs/design/screens/funnel-builder.md`
- **Impacto**: el canvas gana todo el ancho antes ocupado por el inspector. Se evita editar un bloque distinto al que se está viendo.
- **Migración**: ninguna.
- **Verificación**: panel de bloque se cierra al seleccionar otro bloque; panel de paso abre/cierra; canvas 1112px; sin inspector lateral; sin errores de consola.
- **ADR**: no aplica.

## 2026-12-10 — Panel flotante de configuración por bloque

- **Tipo**: feature / design
- **Resumen**: el icono de configuración de la toolbar abre un panel flotante pequeño con las props del bloque. El panel se puede arrastrar por la pantalla y cerrar sin perder cambios.
- **Código**: `src/features/builder/floating-settings.tsx`, `src/features/builder/inspector.tsx`, `src/features/builder/builder-page.tsx`
- **Docs**: `docs/design/screens/funnel-builder.md`, `docs/builder/blocks.md`
- **Impacto**: edición contextual sin depender del inspector lateral; sin cambios de schema.
- **Migración**: ninguna.
- **Verificación**: abrir desde toolbar, mover el panel, editar título y cerrar; sin errores de consola.
- **ADR**: no aplica.

## 2026-12-10 — Indicador de inserción al arrastrar dentro de contenedores

- **Tipo**: design / feature
- **Resumen**: al arrastrar un bloque o elemento de la paleta sobre `section`, `columns` o `feature-grid`, se muestra una línea horizontal que sigue el cursor en el contenedor más interno. Desaparece al soltar o cancelar.
- **Código**: `src/features/builder/dnd/drag-context.tsx`, `src/features/builder/builder-page.tsx`, `src/features/builder/dnd/sortable.tsx`
- **Docs**: `docs/builder/drag-and-drop.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: feedback visual de la posición de inserción; sin cambios de schema.
- **Migración**: ninguna.
- **Verificación**: `data-drop-indicator` aparece durante drag y desaparece al soltar; sin errores de consola.
- **ADR**: no aplica.

## 2026-12-10 — Toolbar contextual y etiquetas por tipo de bloque

- **Tipo**: design
- **Resumen**: la toolbar solo se muestra en el bloque bajo el cursor o seleccionado, evitando toolbars duplicadas en contenedores anidados. Se agrega una etiqueta con el nombre del bloque y un color estable por tipo.
- **Código**: `src/features/builder/block-meta.ts`, `src/features/builder/block-toolbar.tsx`, `src/features/builder/dnd/sortable.tsx`, `src/features/builder/builder-page.tsx`, `src/features/builder/inspector.tsx`, `src/features/builder/ai-panel.tsx`
- **Docs**: `docs/design/screens/funnel-builder.md`, `docs/builder/blocks.md`
- **Impacto**: menos ruido visual; el bloque activo se identifica por color. Sin cambios de schema.
- **Migración**: ninguna.
- **Verificación**: hover en card anidada muestra 1 toolbar; hover en sección muestra 1; bloque seleccionado mantiene toolbar; colores card/section verificados.
- **ADR**: no aplica.

## 2026-12-10 — Contenedores anidados para section, columns y grid

- **Tipo**: feature / schema
- **Resumen**: `section`, `columns` y `feature-grid` pasan a ser contenedores vacíos que aceptan bloques dentro. Se agrega `Block.children`, utilidades de árbol, drop zones internas y renderer recursivo. El builder permite arrastrar desde la paleta o mover bloques entre contenedores.
- **Código**: `src/lib/api/types.ts`, `src/features/builder/tree.ts`, `src/features/builder/builder-page.tsx`, `src/features/builder/dnd/sortable.tsx`, `src/render/block-renderer.tsx`, `src/render/page-renderer.tsx`, `src/mocks/fixtures.ts`, `src/mocks/handlers.ts`, `src/features/builder/inspector.tsx`
- **Docs**: `docs/builder/schema.md`, `docs/builder/blocks.md`, `docs/builder/drag-and-drop.md`, `docs/builder/parity-testing.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: nuevo `children` opcional; los contenedores ya no guardan contenido en `props`. El export y preview recursan por `children`.
- **Migración**: schema sigue en `version: 1`; los contenedores existentes se interpretan como vacíos si no tienen `children`.
- **Verificación**: typecheck, build, contenedor vacío acepta drop, duplicar card anidada, preview/export con estructura anidada.
- **ADR**: no aplica.

## 2026-12-10 — Viewport del canvas y canvas a pantalla completa

- **Tipo**: feature / design
- **Resumen**: se agrega selector Desktop/Tablet/Móvil al topbar. El canvas Desktop ocupa todo el ancho disponible; Tablet y Móvil limitan el ancho a 820/390 px y se centran. El landing usa container queries y tipografía `cqw` para adaptarse al canvas.
- **Código**: `src/features/builder/builder-page.tsx`, `src/styles/landing.css`
- **Docs**: `docs/design/screens/funnel-builder.md`, `docs/builder/blocks.md`, `docs/builder/parity-testing.md`
- **Impacto**: el landing se adapta al contenedor, no al viewport del navegador. Sin cambios de schema.
- **Migración**: ninguna.
- **Verificación**: typecheck, build, anchos de canvas 952/820/390 y revisión visual en móvil.
- **ADR**: no aplica.

## 2026-12-10 — Toolbar flotante por bloque y AI por bloque

- **Tipo**: feature / design
- **Resumen**: cada bloque del canvas muestra una toolbar con iconos para duplicar, eliminar, configuración, mover arriba/abajo y, si aplica, mover izquierda/derecha. Los bloques grandes muestran además una acción de IA que mejora sus props.
- **Código**: `src/features/builder/block-toolbar.tsx`, `src/features/builder/dnd/sortable.tsx`, `src/features/builder/builder-page.tsx`, `src/mocks/handlers.ts`, `src/lib/api/types.ts`, `src/lib/api/client.ts`
- **Docs**: `docs/design/screens/funnel-builder.md`, `docs/builder/blocks.md`, `docs/builder/ai-generation.md`
- **Impacto**: nuevo endpoint `POST /api/ai/block`; sin cambios de schema. La toolbar solo aparece al seleccionar/hover.
- **Migración**: ninguna.
- **Verificación**: typecheck, build, toolbar en imagen/hero/texto, duplicar bloque y AI por bloque.
- **ADR**: no aplica.

## 2026-12-10 — Paleta agrupada y nuevos bloques de layout/acción

- **Tipo**: feature / design
- **Resumen**: la paleta se ordena por grupos (Secciones, Texto, Media y enlaces, Acciones y cards, Conversión y social). Se agregan los bloques `section`, `columns`, `link`, `card` y `modal`, con iconos propios y edición en inspector. El export soporta modales con `<dialog>`.
- **Código**: `src/lib/api/types.ts`, `src/render/block-renderer.tsx`, `src/styles/landing.css`, `src/export/runtime.js`, `src/features/builder/builder-page.tsx`, `src/features/builder/inspector.tsx`, `src/features/builder/block-icons.tsx`, `src/features/builder/ai-panel.tsx`
- **Docs**: `docs/builder/blocks.md`, `docs/builder/schema.md`, `docs/builder/static-export.md`, `docs/design/screens/funnel-builder.md`
- **Impacto**: nuevos `BlockType`; sin cambios de schema version. Los bloques nuevos se pueden usar en el builder y en el export.
- **Migración**: ninguna; los funnels existentes siguen funcionando.
- **Verificación**: typecheck, build, prueba de grupos de paleta, inserción de Modal, export ZIP, apertura/cierre del modal en el HTML exportado.
- **ADR**: no aplica.

## 2026-12-10 — Pasos en header y paleta de bloques rediseñada

- **Tipo**: design
- **Resumen**: los pasos pasan de la barra lateral a una barra horizontal en el header. La paleta de bloques gana cards más grandes, iconos SVG propios y botón de inserción rápida.
- **Código**: `src/features/builder/builder-page.tsx`, `src/features/builder/dnd/sortable.tsx`, `src/features/builder/block-icons.tsx`
- **Docs**: `docs/design/screens/funnel-builder.md`, `docs/builder/drag-and-drop.md`
- **Impacto**: mejor jerarquía visual y espacio para el canvas; sin cambios de schema.
- **Migración**: ninguna.
- **Verificación**: typecheck, build y prueba manual de drag de paleta al canvas.
- **ADR**: no aplica.

## 2026-12-10 — Schema compartido, dnd-kit, IA de landing y export estático

- **Tipo**: feature / refactor
- **Resumen**: se crea `src/render` como renderer compartido para builder, preview y export. dnd-kit permite reordenar pasos/bloques y arrastrar desde la paleta. La IA genera una landing completa con tema y bloques. El export descarga un ZIP estático con HTML, CSS, runtime JS y schema.
- **Código**: `src/render/`, `src/export/`, `src/features/builder/`, `src/mocks/handlers.ts`, `src/lib/api/types.ts`, `src/styles/landing.css`
- **Docs**: `docs/builder/` completo, `docs/builder/decisions/`, `docs/design/domain-model.md`
- **Impacto**: `FunnelStep` ahora incluye `themeId` y `maxWidth`; nuevos bloques (`feature-grid`, `logo-cloud`, `cta`, `footer`) y temas (`aurora`, `minimal`, `neon`, `editorial`, `product`). El export usa el mismo `PageRenderer`.
- **Migración**: schema `version: 1`; los funnels existentes usan `themeId: "aurora"` por defecto. No hay migración de datos reales porque el backend aún no existe.
- **Verificación**: typecheck, build, prueba de drag, generación IA, preview, export ZIP y formulario del HTML exportado.
- **ADR**: `docs/builder/decisions/0001-shared-renderer-export-parity.md`, `docs/builder/decisions/0002-dnd-kit.md`.

## 2026-12-10 — Documentación inicial del builder

- **Tipo**: docs
- **Resumen**: se separa `docs/builder/` con arquitectura, schema, bloques, IA, dnd, export y parity testing.
- **Código**: ninguno.
- **Docs**: `docs/builder/`, `docs/README.md`, `docs/design/README.md`
- **Impacto**: documentación de referencia para futuros cambios.
- **Migración**: ninguna.
- **Verificación**: enlaces locales revisados.
- **ADR**: no aplica.
