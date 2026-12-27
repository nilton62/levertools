# Schema del builder

## PageSchema

```ts
type ThemeId = "aurora" | "minimal" | "neon" | "editorial" | "product";

interface PageSchema {
  version: 1;
  meta: {
    title: string;
    description: string;
    slug: string;
  };
  themeId: ThemeId;
  settings: {
    maxWidth: number;
    background: "theme" | "dark" | "light" | "gradient";
    fontFamily: "sans" | "display" | "serif";
  };
  blocks: Block[];
}
```

## Block

```ts
type BlockType =
  | "hero"
  | "section"
  | "columns"
  | "feature-grid"
  | "headline"
  | "text"
  | "link"
  | "image"
  | "video"
  | "button"
  | "modal"
  | "card"
  | "form"
  | "testimonial"
  | "logo-cloud"
  | "pricing"
  | "faq"
  | "countdown"
  | "cta"
  | "footer";

interface Block {
  id: string;
  type: BlockType;
  variant?: string;
  props: Record<string, unknown>;
  style?: BlockStyle;
  children?: Block[];
}
```

## Estilos de bloque

`Block.style` agrupa la personalización visual:

- `background`: `none`, `color`, `gradient` o `image`.
- `border`: grosor, estilo, color y radio.
- `effects`: sombra por preset y opacidad.
- `layout`: dirección, columnas, gap y alineación.
- `typography`: estilos por campo (`fontSize`, `fontWeight`, `lineHeight`, `letterSpacing`, `textTransform`, `color`, `align`).
- `media`: fit, aspect ratio, object position, overlay y radio.
- `button`: variante, fondo, color de texto, borde, radio, ancho completo, sombra, tamaño, alineación, padding, icono y hover.
- `form`: layout, estilos de input/label/placeholder, altura, mensajes de éxito/error.
- `responsive.tablet` y `responsive.mobile`: tipografía, padding, fondo, borde, efectos, layout, media, botón y visibilidad.
- `advanced`: `anchorId` y `hiddenOn`.
- `FunnelStep.tokens` permite sobrescribir los tokens del tema (`--lp-primary`, `--lp-accent`, `--lp-bg`, `--lp-text`, `--lp-surface`, `--lp-radius`).

Reglas:

- `style` es opcional; los bloques existentes conservan sus props y el CSS del tema.
- Los estilos base se aplican inline en la raíz del bloque.
- Los overrides responsive usan clases (`lp-fs-tablet`, `lp-align-mobile`, `lp-hide-mobile`, `lp-rt-*`, `lp-rm-*`) y CSS variables.
- El espaciado base sigue en props (`marginTop`, `marginRight`, etc.); existe override de padding por dispositivo en `style.responsive`.
- La pestaña **Diseño** del panel edita `style`; **Contenido** edita `props`.
- El contrato completo vive en `src/lib/api/types.ts` y los helpers en `src/render/block-style.ts`.

## Contenedores

`section`, `columns` y `feature-grid` son contenedores:

- Se crean vacíos (`children: []`).
- No llevan contenido por defecto.
- Los bloques se arrastran dentro.
- Pueden anidarse.
- El orden vive en `children`, no en el DOM.
- `style.layout.direction` (o `props.direction` como fallback) define la dirección del contenido. `section` usa `horizontal` por defecto; `columns` y `feature-grid` usan `vertical` por defecto. El valor explícito siempre gana.
- `style.layout.columns` (o `variant`) define 2 o 3 columnas.
- `props.marginTop`, `marginRight`, `marginBottom` y `marginLeft` guardan el margen en px.
- `props.paddingTop`, `paddingRight`, `paddingBottom` y `paddingLeft` guardan el padding en px.
- Los valores por defecto viven en `src/render/container-defaults.ts`; el renderer los aplica si el bloque no los define.
- Al insertar un bloque que no es `section` en la raíz de un paso o fuera de un contenedor, se envuelve en una nueva sección en la posición del drop. No se reutiliza una sección existente.

## Relación con FunnelStep

Un `FunnelStep` de tipo `landing` contiene el schema de la página:

```ts
interface FunnelStep {
  id: string;
  funnelId: string;
  type: StepType;
  name: string;
  order: number;
  themeId: ThemeId;
  maxWidth?: number;
  fontFamily?: string;
  tokens?: {
    primary?: string;
    accent?: string;
    bg?: string;
    text?: string;
    surface?: string;
    radius?: string;
  };
  blocks: Block[];
}
```

- `blocks` es la lista ordenada.
- `themeId` define el preset visual.
- El orden del array es la fuente de verdad.

## Texto enriquecido

Los props de texto pueden contener HTML sanitizado:

- Tags: `b`, `strong`, `i`, `em`, `s`, `del`, `u`, `span`, `font`, `br`, `a`.
- Atributos: `style`, `color`, `href`, `target`, `rel`, `title`.
- Estilos permitidos: color, `font-size`, gradiente de texto (`background-image` + `background-clip: text`) y `text-shadow`.
- Se sanitiza con DOMPurify al editar y al renderizar.
- El texto plano sigue funcionando.
- El export conserva negrita, cursiva, tachado, color, gradiente y sombra.

## Espaciado y alineación

- Todos los bloques aceptan `marginTop`, `marginRight`, `marginBottom`, `marginLeft`, `paddingTop`, `paddingRight`, `paddingBottom` y `paddingLeft` como números en px.
- Se aplican inline en la raíz del bloque cuando existen; los defaults de la UI viven en `src/render/block-spacing.ts`.
- Los campos de texto aceptan `${campo}Align` con `left`, `center` o `right`.
- Si el prop no existe, la alineación efectiva es la que define el CSS del bloque; la toolbar del builder lee esa alineación computada para marcar el botón activo.
- La alineación se aplica como `text-align` inline y se conserva en preview y export.

## Tipografía

- `props.fontFamily` guarda el id de una fuente del catálogo `src/render/fonts.ts`.
- Se aplica como `font-family` inline en la raíz del bloque y sobrescribe `--lp-heading-font`.
- Si falta o no es un id válido, se usa la tipografía del tema.
- `FunnelStep.fontFamily` define la tipografía de todo el canvas; la fuente de cada bloque tiene prioridad.
- El catálogo incluye 45 fuentes de Google Fonts: Sans, Serif, Display y Script.
- `headline` acepta `props.level` con `h1`, `h2`, `h3`, `h4` o `h5`; por defecto `h2`.
- El tamaño de texto se guarda en `${campo}Size` y se aplica al campo completo como `font-size` inline. No modifica solo el rango seleccionado.

## Validación

- `version` debe ser `1`.
- `themeId` debe existir en `themes`.
- `block.type` debe existir en el registry.
- `block.props` se valida contra los defaults y campos permitidos.
- Textos: máximo 2.000 caracteres por bloque.
- URLs: solo `https:`, rutas relativas o `#`.
- Textos: HTML sanitizado permitido (ver Texto enriquecido).
- Sin scripts, iframes ni estilos inline generados por IA.

## Migraciones

- Guardar `version` en cada schema.
- Migraciones explícitas en `src/render/migrations.ts`.
- Si falta un campo, aplicar defaults.
- Nunca romper un funnel existente al cambiar el schema.

## Ejemplo

```json
{
  "version": 1,
  "meta": {
    "title": "Curso de matcha",
    "description": "Aprende a preparar matcha ceremonial.",
    "slug": "curso-matcha"
  },
  "themeId": "aurora",
  "settings": {
    "maxWidth": 1120,
    "background": "gradient",
    "fontFamily": "display"
  },
  "blocks": [
    {
      "id": "b-1",
      "type": "hero",
      "props": {
        "title": "Aprende matcha ceremonial",
        "subtitle": "Una guía práctica para tu ritual diario.",
        "cta": "Quiero la guía"
      }
    }
  ]
}
```
