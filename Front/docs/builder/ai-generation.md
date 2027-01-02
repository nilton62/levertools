# Generación con IA

## Objetivo

El usuario escribe una idea, elige skills y recibe una landing completa y editable sin limitar la creatividad de la IA a un catálogo fijo de bloques.

## Flujo actual (AI-first freeform)

1. El usuario abre **Generar con IA** en el builder y completa prompt, objetivo, tono y tema opcional.
2. El panel carga `GET /api/ai/skills` y permite usar el bundle recomendado, un bundle o hasta 4 skills seleccionables.
3. El frontend llama a `POST /api/ai/landing/freeform`.
4. El backend aplica las skills obligatorias (`freeform-landing-contract` + `landing-conversion-audit`), planifica la dirección y pide a DeepSeek HTML/CSS/JS libre anotado con `data-lt-*`.
5. El backend valida el payload y analiza el HTML con `parse5`: garantiza anclas (`id`) por bloque y extrae `manifest.blocks` con campos `text`, `image`, `link`, `video` y `form`.
6. El panel muestra la propuesta; al aplicarla, el paso guarda `renderMode: "freeform"`, `artifactId`, `artifactPatches` y `freeform`.
7. `FreeformCanvas` renderiza el artefacto en un iframe sandbox y permite editar bloques/campos; los cambios se guardan como parches con autosave.

## Contrato

```ts
interface AiLandingRequest {
  prompt: string;
  goal: "leads" | "ventas" | "registro";
  tone: "profesional" | "cercano" | "directo";
  themeId?: ThemeId;
  bundleId?: string;
  skillIds?: string[]; // máximo 4 seleccionables
}

interface FreeformPatch {
  nodeId: string;
  field: "text" | "image" | "link" | "video" | "form" | "style" | "palette";
  value: unknown;
}

interface FreeformPaletteColor {
  key: string; // #rrggbb
  label: string;
  value: string;
  variable?: string; // --lt-primary, etc.
  count?: number;
}

interface FreeformField {
  key: string;
  nodeId: string;
  field: "text" | "image" | "link" | "video" | "form";
  kind: "text" | "image" | "link" | "video" | "form";
  label: string;
  value: string;
}

interface FreeformBlock {
  id: string;
  type: string;
  label: string;
  anchorId?: string;
  fields: FreeformField[];
}

interface AiLandingResponse {
  name: string;
  themeId: ThemeId;
  blocks: []; // freeform no usa PageSchema
  format: "freeform";
  artifact: {
    id: string;
    html: string;
    css: string;
    js: string;
    manifest: {
      meta: { title: string; description: string };
      palette?: FreeformPaletteColor[];
      blocks: FreeformBlock[];
    };
    patches: FreeformPatch[];
  };
  provider?: string;
  model?: string;
  skillsUsed?: Array<{ id: string; slug: string; name: string; version: number }>;
  plan?: Record<string, unknown> | null;
}
```

## Generación de funnel completo

`POST /api/ai/funnel` permite crear un funnel completo desde el wizard **Crear funnel**:

- Integraciones: oferta de Adcombo (con API key configurada) y Meta Pixel opcional.
- Estructura: sin Adcombo 2 pasos (landing + gracias); Adcombo modo landing 2 pasos (landing de ventas con formulario Adcombo + gracias); Adcombo modo prelanding 3 pasos (prelanding con CTA a `?step=2`, landing de ventas con formulario Adcombo y gracias).
- Prompt libre + **selector de skills** (Automático, bundles como Craft premium/Alta conversión/Editorial/Lead magnet o hasta 4 skills individuales; mismas opciones que el panel IA del builder). El wizard envía `bundleId` o `skillIds`; el backend resuelve las skills en modo freeform (con `freeform-landing-contract` y `landing-conversion-audit` siempre activas), genera cada paso y aplica patches para el CTA de prelanding y el formulario Adcombo, guarda los artefactos/pasos y navega al builder.
- **Landings de referencia (opcional)**: hasta 5 URLs `https://` con rol (General, Prelanding, Landing de ventas, Página de gracias). Botón **Analizar** llama a `POST /api/ai/reference/preview` y muestra título, producto, precio, nº de imágenes, warnings o error. Al generar, el backend extrae contenido/JSON-LD/imágenes de cada URL y lo pasa a la IA como fuente de producto/imágenes sin copiar HTML/CSS; el usuario debe tener permiso para reutilizar el contenido.
- La página pública `/p/:slug?step=N` renderiza cada paso; tras enviar el formulario Adcombo con éxito redirige a `?step=N+1`; el Meta Pixel seleccionado se inyecta en las páginas públicas.

## Toolbar y operaciones por bloque

En el iframe sandbox cada bloque detectado (`[data-lt-block]`) muestra una toolbar al pasar el cursor o al seleccionarlo:

- **Arriba y abajo**: botón `+` para insertar una nueva sección generada por IA antes o después del bloque, y botón de IA (sparkles) para mejorar/corregir esa sección.
- **Esquina**: flechas arriba/abajo para reordenar, duplicar y eliminar (con confirmación).
- Los botones `+` y AI abren un modal con un prompt; `POST /api/ai/landing/freeform/block` devuelve una nueva versión del artefacto con el bloque insertado/mejorado. Duplicar, mover y eliminar usan el mismo endpoint con acciones deterministas.
- Al hacer clic en un bloque de la lista **Bloques detectados** el canvas hace scroll suave hasta ese bloque, lo resalta y lo selecciona en el inspector. El scroll ocurre **solo dentro del iframe** (`window.scrollTo` local, nunca `scrollIntoView`, que se propagaría al builder); en layout apilado (< 1280 px) el padre desplaza únicamente el scroller `main` hasta el panel del lienzo, sin mover la ventana ni ocultar el header. Lo mismo aplica cuando el iframe se recarga tras una mejora/inserción con IA (`onLoad` → `lt:focus`).
- La toolbar vive dentro del iframe sandbox y se comunica con la app solo por `postMessage` (`lt:action`, `lt:focus`); nunca inyecta HTML de la IA en el origen de la app.

```ts
interface FreeformBlockRequest {
  action: "insert" | "improve" | "duplicate" | "delete" | "move";
  artifactId: string;
  patches?: FreeformPatch[];
  blockId: string;
  position?: "before" | "after";
  direction?: "up" | "down";
  prompt?: string;
}

interface FreeformBlockResponse {
  artifact: FreeformArtifact;
  action: FreeformBlockRequest["action"];
  blockId: string | null;
}
```

Al recibir la nueva versión, el builder actualiza el paso con el nuevo `artifactId`, `freeform` y `artifactPatches: []`; los parches previos ya fueron materializados por el backend en el nuevo artefacto.

## Edición en el builder

- **Vista previa**: el botón **Vista previa** del header abre un modal fullscreen con el landing actual renderizado en iframe sandbox, aplicando todos los parches vigentes (incluida paleta) sin necesidad de publicar. Incluye vista Desktop/Tablet/Móvil y cierre con Escape.
- **Iconos**: los iconos SVG inline generados por la IA forman parte del HTML del bloque; no son campos editables por separado, pero se mueven/duplican/eliminan con su bloque y cambian de color con la paleta global. El panel IA muestra la skill **Iconografía SVG propia** (categoría Iconografía) y el preset **Craft premium** la incluye.
- **Sidebar derecho en pestañas**: el panel derecho se divide en **Contenido** (campos del bloque: texto, imagen, vídeo, enlace/formulario), **Estilo** (color de texto, fondo, padding y radio del bloque) y **Diseño** (paleta global de la landing). Solo se muestra una pestaña a la vez; ver `docs/design/screens/funnel-builder.md` y `docs/builder/changelog.md` (2026-01-02).
- **Paleta global** (pestaña **Diseño**): sección "Paleta de la landing" con los colores detectados por el backend (roles semánticos como Principal/Fondo/Superficie/Texto si la IA usó variables `--lt-*`, más colores adicionales). Cada color se cambia con un selector nativo, se previsualiza en vivo reescribiendo el CSS y los atributos de color del iframe, y se guarda como patch `{ nodeId: "__palette__", field: "palette", value: { "#original": "#nuevo" } }`. El botón Restablecer elimina los overrides.
- **Texto**: textarea del inspector o doble clic sobre el texto en el canvas.
- **Imagen**: reemplazo por URL `https` o subida de archivo (data URL, máximo 250 KB); el backend acepta `data:image/*;base64` y URLs seguras.
- **Video**: reemplazo por URL de video (`.mp4`) o embed de YouTube/Vimeo; el backend normaliza enlaces de YouTube/Vimeo a URL embed en `<iframe>`.
- **Enlace / botón CTA**: selector **Sección** (usa `anchorId` de los bloques detectados y genera `#ancla`) o **URL externa** (`https://...`).
- **Formulario**: selector **Sección** (scroll suave al enviar), **URL externa** (redirección/envío nativo) o **Adcombo** (pedido CPA server-side). Al elegir Adcombo se selecciona una de las ofertas configuradas en Integraciones. El backend marca `data-lt-scroll="true"` cuando `action` empieza por `#`; con Adcombo guarda `{ action: "/api/public/adcombo/orders", integration: "adcombo", offerId: "<uuid>" }` (materializado con `?offer=<uuid>` y `data-lt-adcombo-offer`) y el runtime público envía `offerId`, `phone`, `name`, `email`, `address`, `click_id` y UTMs al backend, que completa oferta/precio/IP y llama a AdCombo. En preview solo muestra un aviso sin enviar pedidos reales.
- **Estilo del bloque**: color, fondo, padding y radio.

El doble clic inline no se aplica a imágenes, videos, iframes ni formularios. Los formularios no se envían dentro del iframe del builder; al hacer clic o enviar se seleccionan para editar su acción.

## Backend y skills

- El backend requiere `BUILDER_IA_DEEPSEEK` y usa `AI_MODEL` (por defecto `deepseek-flash`); en freeform el timeout es 180 s y `max_tokens=24000`.
- Las skills obligatorias en freeform son `freeform-landing-contract` y `landing-conversion-audit`; se aplican siempre en backend y no se envían desde el frontend.
- Skills seleccionables: `landing-art-direction`, `sales-landing-copywriting`, `funnel-landing-structure`, `taste-frontend` (dirección de arte anti-plantilla), `impeccable-design` (craft visual/UX/accesibilidad), `emil-design-eng` (motion/interacción/rendimiento) e `iconography-system` (iconografía SVG original). El panel permite elegir bundles o combinar hasta 4 skills.
- Bundle **Craft premium**: Taste Frontend + Impeccable Craft + Design Engineering (Emil) + Iconografía SVG propia. Es una opción explícita (no el preset recomendado por defecto, que sigue siendo Alta conversión).
- **Iconos**: las landings freeform incluyen iconos SVG inline originales creados por la IA (no biblioteca fija, sin emojis, fuentes de iconos ni CDNs). El HTML final conserva esos iconos; el backend solo sanea scripts/eventos/`<foreignObject>` dentro de SVG y añade `focusable="false"`. Los iconos usan `currentColor`/`--lt-*`, por lo que la paleta global los recolorea.
- El panel muestra las skills con su categoría y tags; al elegir un bundle se muestra su descripción. La propuesta muestra las `skillsUsed` devueltas por el backend.
- El catálogo (`GET /api/ai/skills`) solo expone metadata pública; nunca `contentMd`.
- El backend guarda el artefacto en `landing_artifacts` y los parches en `funnel_steps.artifact_patches`.

## Seguridad

- El iframe del builder usa `sandbox="allow-scripts allow-forms"` (sin `allow-same-origin`).
- La página pública freeform se sirve con CSP `sandbox allow-scripts allow-forms`.
- El HTML/JS generado nunca se inyecta en el DOM de la app autenticada.
- El backend valida URLs de parches (`https`, `/`, `#`, `data:image/*;base64` para imágenes); otros esquemas se ignoran.
- El patch de paleta solo acepta colores válidos (`hex`/`rgb`/`hsl` parseables) y se aplica en una sola pasada a todo el CSS y HTML; en colores con alpha conserva la opacidad original. El preview del iframe reescribe únicamente el CSS y los atributos de color originales, sin inyectar HTML de la IA en la app.
- El payload JSON de la API tiene límite de 1 MB; por eso la subida de imagen del builder limita el archivo a 250 KB y el frontend no duplica el `freeform` completo al guardar.
- El runtime confiable de la página pública añade scroll suave para enlaces `#ancla`, botones con `data-lt-href` y formularios con `action="#ancla"`/`data-lt-scroll`.

## Modo bloques (legado)

Los endpoints `POST /api/ai/landing` y `POST /api/ai/landing/deepseek` siguen disponibles en el backend por compatibilidad (`PageSchema`, máximo 20 bloques), pero el builder actual solo genera y edita landings freeform. Los pasos antiguos con bloques muestran un CTA para regenerar con IA.

## Reglas de UX

- Mostrar propuesta antes de aplicar.
- Aplicar pide confirmación si reemplaza contenido.
- Regenerar sin perder el prompt.
- Error con reintento y mensaje en español.
