# Funnel Builder

> **Nota (2026-12-19):** el builder actual es AI-first y su chrome vive en la identidad **"Consola nocturna"** (`.darkroom`): negro grafito, oro claro como señal de acción y la landing generada como única superficie clara. La IA genera una landing libre HTML/CSS/JS y el sistema detecta bloques/campos editables. Las secciones de paleta, dnd-kit e inspector describen el MVP anterior; ver `docs/builder/changelog.md` y `docs/builder/ai-generation.md`.

## Chrome actual (2026-12-19)

- **Raíz**: contenedor `.darkroom` a pantalla completa (`lg:h-dvh`, sin gradientes ni halos); comparte los tokens oscuros globales de "Consola nocturna".
- **Cabecera**: volver a Funnels (botón con borde), marca `L` en bloque oro con texto tinta, input del nombre del funnel, estado de guardado en tag mono (`Guardado` / `Guardando` / `Error`) y acciones **Vista previa**, **Generar con IA** y **Publicar** (oro).
- **Pasos**: barra horizontal con tabs rectangulares, número en mono, nombre y tipo; activo en bloque oro (`bg-primary text-on-primary`) con texto tinta; botón discontinuo **Añadir paso** y eliminar paso.
- **Workspace**: rejilla de tres columnas (`240px | flexible | 324px`) en `xl` con scroll interno; en 1024–1279 px los paneles se apilan y el `main` hace scroll. Toolbar superior con título display **Landing libre**, contador de bloques y toggle segmentado Desktop/Tablet/Móvil con activo oro.
- **Canvas**: cabecera mono (`Lienzo · Desktop · Vista en vivo` / `iframe aislado`), marco con marcas de corte (`CornerMarks`) alrededor del iframe `sandbox="allow-scripts allow-forms"`; el iframe blanco es la única superficie luminosa. La toolbar inyectada en el iframe usa grafito `#080908` y oro `#f6d662`.
- **Paneles**: lista de bloques plana (activo con borde y tinte oro `border-primary/60 bg-primary/10`). El sidebar derecho se organiza en **tres pestañas** (control segmentado sticky, `role="tablist"`, activo oro con texto tinta, navegación con flechas ←/→ y foco oro) para no mostrar todo a la vez:
  - **Contenido** (por defecto): título del bloque seleccionado + sus campos editables (texto, imagen/URL/subir archivo, vídeo, enlace/acción, formulario/Adcombo). Si no hay bloque: estado vacío punteado.
  - **Estilo**: color de texto, fondo, padding y radio del bloque seleccionado, con ayuda de aplicación instantánea.
  - **Diseño**: **paleta de la landing** global, rejilla plana de 2 columnas: cada color es un swatch grande clicable (input color nativo accesible) con etiqueta de rol, hex en mono `tabular`, variable/usos, botón de copiar hex y, si está ajustado, punto oro y botón de restablecer individual; cabecera con contador y **Restablecer** global.
  - Un punto oro en la pestaña **Diseño** indica que hay colores ajustados; en **Estilo**, que el bloque tiene estilos propios. Si estás en **Diseño** y seleccionas un bloque en la lista o el lienzo, el sidebar vuelve automáticamente a **Contenido**.
  - Sin `slate/sky/white`, gradientes ni sombras.
- **Vista previa**: portal `createPortal` con clase `darkroom`, cabecera con toggle de dispositivo oro, marco de corte y cierre con Escape.
- **Modales del builder** (confirmaciones, prompt de bloque, URL publicada): `theme="darkroom"` para que el portal herede los tokens oscuros.
- **Tipografía y tokens**: Bricolage Grotesque + Manrope + JetBrains Mono; ver [`DESIGN.md`](../../../DESIGN.md) y [`tokens.md`](../design-system/tokens.md).

Arquitectura, schema, bloques, dnd-kit y export: [docs/builder/](../../builder/README.md).

- **Ruta**: `/funnels/:id/builder`
- **Objetivo**: crear y editar el funnel paso a paso con asistencia de IA.
- **Prioridad**: crítica. Es el core del producto.

## Layout desktop

```text
┌──────────────────────────────────────────────────────────────┐
│ Topbar: ← Funnels | Nombre | Guardado | Preview | Exportar | IA | Publicar │
├──────────────────────────────────────────────────────────────┤
│ Pasos: [Landing] [Captura de leads] [Gracias] [+ Paso]       │
├───────────────┬──────────────────────────────────────────────┤
│ Bloques       │ Canvas del paso                              │
│ Hero  Título  │  Bloques editables                           │
│ Texto Imagen  │  Toolbar contextual + etiqueta por tipo       │
│ ...           │  Configuración en panel flotante              │
└───────────────┴──────────────────────────────────────────────┘
```

## Topbar

- Volver a Funnels (confirma si hay cambios sin guardar).
- Nombre editable.
- Estado: `Guardado`, `Guardando`, `Error`.
- Deshacer y rehacer.
- Menú **Limpiar**: “Limpiar este paso” o “Limpiar todo el funnel”, con confirmación y undo.
- Preview desktop/tablet/mobile.
- Exportar.
- Publicar.
- Abrir/cerrar asistente IA.

## Barra de pasos (header)

- Pasos en una barra horizontal debajo del topbar.
- Cada paso muestra icono, nombre y número de bloques.
- Reordenar con drag and drop horizontal.
- Seleccionar paso; el paso activo se resalta.
- Eliminar el paso activo desde la misma tab.
- Botón “+ Paso” para agregar uno nuevo.
- Scroll horizontal en pantallas estrechas.

## Canvas

- Render del paso seleccionado.
- Bloques: hero, section, columns, feature-grid, headline, text, link, image, video, button, modal, card, form, testimonial, logo-cloud, pricing, faq, countdown, cta, footer.
- `section`, `columns` y `feature-grid` son contenedores vacíos que aceptan bloques dentro.
- Configuración del paso: nombre, tipo, tema, tipografía de todo el canvas y ancho máximo.
- Configuración de bloques con texto: tipografía, márgenes y padding.
- La configuración de cualquier bloque permite margen y padding arriba, derecha, abajo e izquierda.
- La configuración de bloques con texto incluye tipografía con 45 fuentes de Google Fonts (Sans, Serif, Display y Script).
- La dirección del contenido se puede cambiar en la configuración del bloque: `section` usa horizontal por defecto; `columns` y `feature-grid` usan vertical por defecto.
- Al arrastrar dentro de un contenedor, una línea horizontal sigue al cursor e indica dónde se va a insertar.
- Si el canvas está vacío, arrastrar cualquier bloque crea una sección automáticamente y lo coloca dentro.
- Soltar un bloque fuera de un contenedor crea una nueva sección en la posición del drop; no lo mete en un bloque, columna o sección existente.
- Los bloques ocupan todo el ancho del canvas; no hay márgenes laterales externos.
- El ancho máximo y el padding se aplican dentro del bloque mediante `.lp-container`.
- Los contenedores anidados no vuelven a limitar el ancho de sus hijos.
- Paleta agrupada: Secciones, Texto, Media y enlaces, Acciones.
- Doble clic sobre un texto para editarlo directamente.
- Al seleccionar texto aparece una toolbar inferior con negrita, cursiva, tachado, subrayado, tamaño de texto, alineación izquierda/centro/derecha, enlace y un selector de estilo.
- El subrayado y el enlace se aplican solo al texto seleccionado.
- La opción de enlace no aparece en etiquetas de botones ni dentro de otro enlace.
- El tamaño de texto aplica a todo el campo de texto seleccionado (10–72 px).
- La alineación activa de la toolbar coincide con la alineación real del bloque: centrada donde el diseño lo requiere (títulos, textos, testimonios, CTA) e izquierda en cards y footer.
- La alineación se aplica a todo el campo de texto y se conserva al salir de la edición.
- El selector permite color sólido, gradiente de texto y sombra con color, offsets y blur.
- La toolbar de formato solo afecta al texto seleccionado.
- Selección de bloque con outline.
- Insertar bloque entre bloques.
- Reordenar con drag and drop (`@dnd-kit`) o botones arriba/abajo en MVP.
- Acciones: duplicar, eliminar, mover.

## Viewport del canvas

- Selector en el topbar: Desktop, Tablet y Móvil.
- Desktop ocupa todo el ancho disponible del centro.
- Tablet limita el canvas a `820px`.
- Móvil limita el canvas a `390px`.
- El canvas se centra en tablet/móvil y mantiene altura completa.
- El landing usa **container queries** y unidades `cqw`, por lo que se adapta al ancho del canvas, no al ancho del navegador.
- El bloque `feature-grid` conserva sus 2–3 columnas en tablet y móvil; no colapsa a una sola columna.
- `columns` sí colapsa a una columna por debajo de `768px`.
- El viewport elegido se muestra junto al tipo de paso.

## Toolbar de bloque

- Aparece solo en el bloque que está bajo el cursor o en el bloque seleccionado; no se muestran todos los toolbars de los bloques anidados.
- El bloque activo muestra una etiqueta superior con su nombre y color según el tipo (`Card` teal, `Video` fucsia, `Texto` naranja, etc.).
- El toolbar flota dentro de la esquina superior derecha del bloque y solo muestra iconos, con tooltip y `aria-label`.
- Acciones: duplicar, eliminar, configuración, asistente IA (solo bloques grandes), mover arriba, mover abajo.
- El nivel `H1`–`H5` del `headline` se cambia en la toolbar de texto al seleccionar el título.
- Mover izquierda/derecha solo en bloques que pueden ir en columna; los bloques full-width (`hero`, `section`, `columns`, `feature-grid`, `cta`, `footer`) no lo muestran.
- El asistente IA por bloque está disponible en `hero`, `section`, `columns`, `feature-grid`, `image`, `video` y `cta`.
- El icono de configuración abre un panel flotante pequeño y arrastrable, no el inspector lateral.
- El panel se puede mover por la pantalla y editar las props del bloque sin cerrar el canvas.
- Duplicar inserta una copia justo después y la selecciona.

## Configuración flotante

- No hay inspector lateral fijo.
- El icono de configuración del bloque abre un panel flotante arrastrable.
- El panel tiene pestañas **Contenido** y **Diseño**.
- **Diseño** incluye Fondo, Borde y radio, Efectos, Layout, Tipografía por campo, Responsive, Media, Botón, Formulario y Avanzado.
- **Contenido** mantiene los campos de texto, URLs y datos del bloque.
- El selector Tablet/Móvil permite overrides de texto, padding, fondo, borde, sombra, layout, media y botón.
- **Avanzado** permite ID/ancla y ocultar por dispositivo.
- La configuración del paso incluye tokens de marca (fondo, texto, primario, acento, superficie y radio).
- Presets rápidos de bloque y acciones de limpiar, copiar y pegar estilo.
- El bloque de imagen permite URL, caption y enlace (la subida directa requiere `/api/uploads`).
- El bloque de video acepta YouTube/Vimeo o un archivo MP4/WebM.
- El formulario permite estilos de input, layout inline y webhook.
- Si el usuario selecciona otro bloque, el panel se cierra automáticamente.
- El engranaje del canvas abre la configuración del paso (nombre, tipo, tema, tipografía y ancho).
- Cambiar de paso cierra cualquier panel abierto.
- El panel no bloquea el canvas.

## Asistente IA

- Modal centrado con overlay, no panel lateral.
- Prompt + objetivo + tono + tema.
- Propuesta con bloques generados.
- Acciones: aplicar landing y regenerar.
- No sobrescribe sin confirmación.
- Undo después de aplicar.
- Cierra con Escape, con la X o clic en el overlay.

## Estados

- **loading**: skeleton del builder.
- **empty**: funnel sin pasos → CTA crear/IA.
- **saving**: indicador en topbar.
- **save error**: reintentar y conservar cambios.
- **preview**: desktop/tablet/mobile.
- **publish error**: draft conservado + mensaje.
- **IA generating**: progreso y cancelar.
- **IA error**: reintentar o escribir de nuevo.

## Atajos

- `Ctrl/Cmd + S`: guardar.
- `Ctrl/Cmd + Z`: undo.
- `Ctrl/Cmd + Shift + Z`: redo.
- `Delete`: eliminar bloque seleccionado (con confirmación si aplica).
- `Escape`: cerrar inspector/IA/preview.

## Responsive

- Desktop: 3 columnas.
- Tablet: pasos colapsables, inspector drawer.
- Móvil: preview y edición limitada; aviso de que la edición completa es desktop.

## Datos mock

- Funnel con 3 pasos.
- Paso landing con hero, headline, text, image, button.
- Propuesta IA de ejemplo.

## Criterios de aceptación

- [ ] Se puede agregar, seleccionar y editar un bloque.
- [ ] Se puede reordenar un paso/bloque.
- [ ] Autosave muestra estado.
- [ ] Preview cambia de viewport.
- [ ] IA propone y aplica con confirmación.
- [ ] Undo revierte el último cambio.
- [ ] Publicar genera URL mock.
- [ ] Funciona con teclado.
