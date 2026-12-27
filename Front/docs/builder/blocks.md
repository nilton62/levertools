# Bloques

## Registry

Cada bloque se define una vez:

```ts
interface BlockDefinition {
  type: BlockType;
  label: string;
  category: "hero" | "content" | "conversion" | "social" | "layout";
  defaultProps: Record<string, unknown>;
  fields: FieldDefinition[];
  render: (props: BlockProps, mode: RenderMode) => ReactNode;
}
```

El builder, el inspector, el preview y el export leen del mismo registry.

## Bloques del MVP

| Bloque | Uso |
| --- | --- |
| `hero` | Título principal, subtítulo y CTA. |
| `section` | Contenedor vertical vacío. |
| `columns` | Contenedor de 2–3 columnas, vacío. |
| `feature-grid` | Contenedor grid de 2–3 columnas, vacío. |
| `headline` | Título de sección. |
| `text` | Párrafo de contenido. |
| `link` | Enlace de texto. |
| `image` | Imagen o placeholder con alt. |
| `video` | Embed o placeholder de video. |
| `button` | CTA. |
| `modal` | Botón que abre un modal con contenido. |
| `card` | Card compacta con CTA, pensada para contenedores. |
| `form` | Captura de email/lead. |
| `testimonial` | Cita + autor. |
| `logo-cloud` | Logos de clientes. |
| `pricing` | Plan o precio. |
| `faq` | Preguntas con `<details>`. |
| `countdown` | Cuenta atrás con fecha objetivo. |
| `cta` | Bloque final de conversión. |
| `footer` | Links y copyright. |

## Paleta

Orden de la paleta en el builder:

1. **Secciones**: `section`, `columns`, `feature-grid`.
2. **Texto**: `headline`, `text`.
3. **Media y enlaces**: `image`, `video`, `link`.
4. **Acciones**: `button`, `form`.

## Variantes

- `hero`: `centered`, `split`, `minimal`.
- `feature-grid`: `cards`, `list`, `bento`.
- `pricing`: `single`, `cards`, `comparison`.
- `cta`: `banner`, `card`.
- `testimonial`: `quote`, `avatar`.

La IA puede elegir variante; no inventa estilos fuera del tema.

## Responsive

- El CSS del landing usa **container queries** sobre `.lp-page`, no media queries de viewport.
- La tipografía usa `cqw` para adaptarse al ancho del canvas.
- El canvas del builder puede simular Desktop, Tablet (820px) y Móvil (390px).
- `responsive.mobile` y `responsive.tablet` pueden sobrescribir props simples.
- El editor muestra el viewport seleccionado; el export usa el mismo CSS.

## Edición de texto

- Doble clic sobre un texto entra en modo edición.
- Funciona en títulos, párrafos, botones, cards, precios, CTA, modal y footer.
- Al seleccionar un rango de texto aparece una toolbar en la parte inferior central del bloque.
- Acciones: negrita, cursiva, tachado, subrayado, tamaño de texto, alineación izquierda/centro/derecha, enlace y selector de estilo.
- El subrayado se aplica solo al texto seleccionado.
- El enlace se aplica solo al texto seleccionado, con un popover para URL y “abrir en nueva pestaña”.
- El popover permite editar o quitar un enlace existente y añade `https://` si falta el protocolo.
- La opción de enlace no aparece en etiquetas de botones ni dentro de otro enlace.
- El tamaño de texto se aplica a **todo el campo de texto**, no solo al rango seleccionado.
- Se guarda en el prop `${campo}Size` y se aplica como `font-size` inline en el elemento del texto.
- La alineación se aplica a todo el campo de texto y se guarda en el prop `${campo}Align` (`left`, `center`, `right`).
- La toolbar muestra como activa la alineación efectiva del bloque: si no hay prop, usa la que define el CSS del bloque (centrada en títulos, textos, testimonios y CTA; izquierda en cards y footer).
- El selector tiene tabs: **Color**, **Gradiente** y **Sombra**.
- Color: picker completo + hex.
- Gradiente: dos stops, picker, ángulo y preview.
- Sombra: color, offset X/Y, blur y preview.
- Solo se aplica al texto seleccionado.
- El HTML se sanitiza con DOMPurify.
- El preview y el export renderizan el mismo HTML sanitizado.

## Modelo de estilos

- El panel de configuración tiene pestañas **Contenido** y **Diseño**.
- **Diseño** incluye Fondo, Borde y radio, Efectos, Layout, Tipografía por campo, Responsive, Media, Botón, Formulario y Avanzado.
- Los valores se guardan en `Block.style` y se aplican en la raíz del bloque; el contenido sigue en `props`.
- Los overrides responsive de texto, padding, fondo, borde, sombra, layout, media y botón se configuran con el selector Tablet/Móvil.
- **Avanzado** permite ID/ancla y ocultar en desktop, tablet o móvil.
- **Media** aplica fit, aspect ratio, posición, overlay y radio a `image` y `video`.
- **Botón** aplica variante, tamaño, colores, radio, sombra, ancho completo, alineación, padding, icono y hover.
- **Formulario** aplica layout, estilos de input/label/placeholder y mensajes.
- **Tokens de marca** en la configuración del paso sobrescriben colores y radio del tema.
- Presets rápidos: Panel, Outline y Destacado; además de Limpiar, Copiar y Pegar estilo.
- Los bloques sin `style` mantienen el diseño del tema.
- El contrato está en `src/lib/api/types.ts` y los helpers en `src/render/block-style.ts`.

## Espaciado de bloques

- Todos los bloques tienen margen y padding por lado (arriba, derecha, abajo, izquierda) en su configuración.
- Se aplican como estilo inline en el elemento raíz del bloque.
- Defaults inteligentes:
  - `section`: 56 px arriba/abajo y 24 px laterales.
  - `columns` y `feature-grid`: 0 de padding; el espacio lo aporta la sección padre.
  - Bloques de contenido (`headline`, `text`, `link`, `image`, `video`, `button`, `form`, etc.): 16 px arriba/abajo y 24 px laterales.
  - Secciones creadas automáticamente al soltar un bloque: 16 px arriba/abajo.
- Si el bloque todavía no tiene valores guardados, el panel muestra los defaults de `src/render/block-spacing.ts` y el render conserva el CSS del tema hasta que el usuario edita.
- Cuando el bloque tiene padding propio, la clase `lp-spaced` elimina el padding lateral de `.lp-container` para no duplicarlo.
- En móvil, solo las secciones completas conservan el padding grande; los bloques tight mantienen 16 px.

## Tipografía de bloques

- La configuración de bloques con texto incluye un selector **Tipografía**.
- Catálogo de 45 fuentes de Google Fonts en `src/render/fonts.ts`, agrupadas en Sans, Serif, Display y Script.
- Se guarda en `props.fontFamily` como id de la fuente.
- Se aplica en la raíz del bloque con `font-family` y `--lp-heading-font`, por lo que afecta a títulos y textos del bloque.
- “Predeterminada del tema” quita la fuente personalizada.
- El paso también tiene su propio selector de tipografía que afecta a todo el canvas; la fuente del bloque tiene prioridad sobre la del paso.
- El builder carga todas las fuentes; el export carga solo las usadas por el paso y el tema.
- `image` y `video` no muestran el selector.

- El bloque `text` ocupa el 100% del ancho del contenedor; no tiene un límite de 60 caracteres.
- El bloque `text` permite alinear el texto con la toolbar sin cambiar su ancho.

## Títulos

- El bloque `headline` permite elegir el nivel del título desde la toolbar de texto, al seleccionar su contenido: `H1`, `H2`, `H3`, `H4` o `H5`.
- Se guarda en `props.level` y por defecto es `h2`.
- El nivel cambia la etiqueta renderizada y su escala visual: `h1` es el mayor y `h5` el menor.
- El contenido del título se conserva al cambiar de nivel.

## Media

- `image` usa una URL https o ruta pública, caption y enlace. La subida directa requiere el endpoint `/api/uploads`.
- `video` acepta YouTube, Vimeo o un archivo MP4/WebM con poster.
- Media style: fit, aspect ratio, object position, overlay y radio.
- El responsive permite cambiar el aspect ratio por dispositivo.

## Formularios

- Layout apilado o en línea.
- Estilos de input: fondo, borde, radio, texto, placeholder y altura.
- Color de label y mensajes de éxito/error.
- Consentimiento opcional y webhook opcional.
- En el builder el envío es mock; en el export, si hay webhook, se hace `POST` JSON con el email.

## Botones y enlaces

- Botón: variante, tamaño, colores, radio, sombra, ancho completo, alineación, padding, icono y hover.
- Enlaces y botones permiten abrir en la misma pestaña o en una nueva con `rel="noopener noreferrer"`.
- Los iconos disponibles son flecha, check, descarga, enlace externo, play, carrito y sparkles.

## Tokens y presets

- Los tokens del paso sobrescriben `--lp-primary`, `--lp-accent`, `--lp-bg`, `--lp-text`, `--lp-surface` y `--lp-radius`.
- Presets de bloque: Panel, Outline y Destacado.
- Acciones: limpiar estilo, copiar estilo y pegar estilo entre bloques.

## Contenedores anidados

- `section`, `columns` y `feature-grid` se crean vacíos.
- Muestran una zona “Arrastra bloques aquí” mientras están vacíos.
- Aceptan bloques de la paleta y bloques existentes.
- Cualquier bloque que no sea `section` se envuelve en una **nueva** sección al soltarse en la raíz del paso o fuera de un contenedor.
- No se inserta dentro de un bloque, columna o sección existente si el drop cae fuera de ellos.
- Si el puntero no está sobre ningún bloque, contenedor o canvas, el drop se cancela.
- La dirección y las columnas se configuran en **Diseño > Layout** y se guardan en `style.layout`.
  - `section` usa `horizontal` por defecto.
  - `columns` y `feature-grid` usan `vertical` por defecto.
- En horizontal, `columns` y `feature-grid` distribuyen sus hijos en 2 o 3 columnas y `section` los coloca lado a lado en un grid auto-fit.
- El gap por defecto de los contenedores es **4 px**; se puede aumentar desde **Diseño > Layout**.
- `feature-grid` mantiene sus 2–3 columnas en tablet y móvil (`lp-grid--fixed`); no colapsa a una sola columna.
- `columns` se apila en anchos menores de `768px`.
- En móvil, el grid fijo reduce el gap y el padding de las cards para que quepan.
- En vertical, los hijos se apilan.
- La configuración del bloque permite ajustar margen y padding arriba, derecha, abajo e izquierda.
- El renderer y el export recursan por `children`.
- Las operaciones de mover, duplicar y eliminar usan el árbol de bloques.

## Toolbar de bloque

Cada bloque del canvas muestra una toolbar flotante solo cuando está bajo el cursor o seleccionado:

- etiqueta superior con el nombre del bloque y color por tipo,
- duplicar,
- eliminar,
- configuración (abre un panel flotante arrastrable),
- asistente IA (solo bloques grandes),
- mover arriba,
- mover abajo,
- mover izquierda/derecha si el bloque es compatible con columna.

Bloques full-width (`hero`, `section`, `columns`, `feature-grid`, `cta`, `footer`) no muestran mover izquierda/derecha.

Colores por tipo: cada `BlockType` tiene un color estable; todos los videos comparten el mismo color, todos los textos otro, etc. La tabla vive en `src/features/builder/block-meta.ts`.

## Ancho y padding

- Cada bloque ocupa todo el ancho disponible; no tiene márgenes laterales externos.
- El contenido interno se limita con `.lp-container`, que usa `--lp-content-max` y padding lateral.
- Los bloques full-width llevan el fondo hasta los bordes y el contenido centrado dentro.
- Los contenedores anidados resetean el `.lp-container` interno para no duplicar márgenes.
- El ancho máximo del paso se configura en la configuración del paso.

## Estilos

- Clases semánticas en `src/styles/landing.css`.
- Variables por tema: `--lp-bg`, `--lp-surface`, `--lp-text`, `--lp-muted`, `--lp-primary`, `--lp-accent`, `--lp-radius`.
- Nada de estilos inline generados por IA.
- Sin `!important` salvo caso justificado.

## Accesibilidad

- Un `h1` por página.
- Contraste AA.
- Botones y links con texto.
- Imágenes con `alt`.
- FAQ con `<details>`/`<summary>`.
- Formularios con labels visibles.
- `prefers-reduced-motion` respetado.

## Seguridad

- Texto escapado por React y por el runtime.
- Sin HTML crudo.
- Imágenes solo desde URLs permitidas.
- Sin scripts de usuario.
