# Diseño — "Consola nocturna" para la landing

Fuente de verdad del sistema de la app: `Front/DESIGN.md` y `Front/.opencode/skills/frontend-design/`. Esta landing reutiliza el mismo mundo visual para que el salto a `app.levertools.com` se sienta continuo.

## Paleta (tokens semánticos en `src/styles/theme.css`)

| Token | Valor | Uso |
| --- | --- | --- |
| `--color-bg` | `rgb(8 9 8)` | Fondo raíz |
| `--color-bg-elevated` | `rgb(13 15 13)` | Zonas hundidas / inputs |
| `--color-surface` | `rgb(18 21 18)` | Cards y paneles |
| `--color-surface-solid` | `rgb(22 25 22)` | Modales / superficies sólidas |
| `--color-border` | `rgb(48 53 46)` | Filetes de 1 px |
| `--color-text` | `rgb(244 246 238)` | Texto principal (hueso) |
| `--color-muted` | `rgb(168 173 160)` | Cuerpo secundario |
| `--color-subtle` | `rgb(132 137 124)` | Metadatos (≥4.5:1) |
| `--color-primary` | `rgb(246 214 98)` | Único acento de acción (oro claro) |
| `--color-on-primary` | `rgb(12 13 10)` | Texto sobre oro |
| `--color-mint` / `--color-amber` / `--color-coral` | `rgb(94 214 164)` / `rgb(247 154 72)` / `rgb(255 122 122)` | Solo estados |
| `--color-cobalt` | `rgb(126 166 255)` | Información puntual; nunca compite con el oro |

Reglas: **sin gradientes, glass, glows, halos ni sombras difusas**; jerarquía por contraste de grafito y filetes de 1 px; el oro se reserva a acción/foco/dato activo; un CTA oro por bloque visible.

## Tipografía (self-hosted, copiada de `Front/public/fonts`)

- **Bricolage Grotesque 700–800**: titulares y cifras, tracking negativo (`-0.03em`), máximo ~6rem con `clamp`.
- **Manrope 400–700**: UI y cuerpo, medida 65–75ch.
- **JetBrains Mono 500**: etiquetas y datos, 11–12 px, mayúsculas cortas con tracking `0.06em`.

`@font-face` con `font-display: swap` y `preload` de las fuentes críticas (Bricolage latin + Manrope latin).

## Geometría y ritmo

- Radios: `4px` etiquetas, `8px` controles, `12px` paneles; `999px` solo indicadores.
- Rejilla base 4 px; contenedor `max-w-[1200px]` con padding 20 px móvil / 40 px escritorio; secciones con separación generosa (`clamp(72px, 10vw, 140px)`).
- Breakpoints: 640 / 1024 / 1280. Móvil primero en el CSS.
- Alternar ritmos: hero asimétrico producto + texto; problema editorial en dos columnas; pasos en línea temporal; bento asimétrico de funciones; galería tipo consola; precio en bloque ancho; FAQ en acordeón; CTA final en panel oro-tinta o bloque de contraste.

## Momento de firma

- **Hero product-led**: titular gigante a la izquierda y, a la derecha, una **captura real del builder/dashboard** enmarcada en una "consola" (barra superior con puntos y slug `app.levertools.com/funnels/…/builder`), con un detalle oro (borde/indicador) y una leve elevación 3D al hacer scroll/hover. Sin glows.
- **Banda de pasos** con numeración real de secuencia (01–04) en mono y línea conectora.
- **Galería** con pestañas o carrusel estático de capturas reales; la imagen activa con marco `panel` y pie mono.
- Un solo momento de movimiento orquestado (entrada del hero + reveal de secciones); el resto, transiciones discretas.

## Capturas reales

- Se capturan de la app real (misma UI que `app.levertools.com`) con Chrome headless a 1440×900, tema oscuro, datos demo limpios: Dashboard, Funnels, Builder, Dominios, Integraciones.
- Formato WebP (calidad ~82) en `public/screenshots/`; `width`/`height` explícitos, `loading="lazy"` salvo la del hero (`fetchpriority="high"`), `alt` descriptivo traducido.
- Si una pantalla necesita sesión, se captura contra el entorno local con datos demo (nunca datos reales de clientes).

## Movimiento

- Duraciones: press 100–160 ms, hover/color ~150–200 ms, reveals 400–600 ms con ease-out fuerte.
- Solo `transform` y `opacity`. `IntersectionObserver` para reveals; `prefers-reduced-motion: reduce` desactiva todo.
- Foco visible: anillo oro (`outline` 2 px + offset 2 px) en todos los interactivos.

## Accesibilidad

- Contraste AA en texto y controles; `aria-expanded` en FAQ y menú móvil; `aria-current` en el selector de idioma; skip link al contenido; navegación completa por teclado; landmarks (`header`, `main`, `nav`, `footer`); imágenes con `alt`; botones reales (no `div` cliclables).

## SEO y metadatos

- `lang` dinámico según idioma activo; `<title>` y `meta description` traducidos; Open Graph/Twitter con `og-image.png`; `canonical` a `https://www.levertools.com/`; JSON-LD `SoftwareApplication` (`applicationCategory: BusinessApplication`, `operatingSystem: Web`, `offers.price: 0`).
- `robots.txt` y `sitemap.xml` estáticos.
