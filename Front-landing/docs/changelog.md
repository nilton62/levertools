# Changelog — Front-landing

## 2026-12-30

### Implementación de la landing (ES/EN/PT) con capturas reales

- **Scaffold**: React 19.3.1 + Vite 8.4.6 + TypeScript 7.1.2 + Tailwind CSS 4.3.5 (`@tailwindcss/vite`), `lucide-react` 1.97.0. `wrangler.jsonc` para Cloudflare Workers Static Assets (`levertools-landing`). Fuentes self-hosted copiadas de `Front/public/fonts` y `favicon.svg` reutilizado.
- **Sistema visual**: tokens "Consola nocturna" en `src/styles/theme.css` (`@theme` Tailwind v4), componentes `.btn-*`, `.lt-panel`, `.lt-console` (marco de consola), animaciones de entrada con `prefers-reduced-motion`. Sin gradientes, glass ni glows.
- **Secciones** (`src/components/`): Navbar sticky con menú móvil, selector de idioma y CTA; Hero product-led con captura del builder en marco de consola; barra de capacidades; Problema + comparativa "Sin/Con Levertools"; Cómo funciona (4 pasos); Funciones en bento asimétrico (IA copiloto, builder, dominios, Adcombo, Meta Pixel, métricas + export); Galería interactiva con pestañas y capturas reales; Casos de uso (emprendedores, marketers, agencias); Precio "Gratis"; FAQ en acordeón; CTA final; Footer.
- **Contenido y CTA**: copy completo en español, inglés y portugués (`src/i18n/es.ts`, `en.ts`, `pt.ts`, tipados por `Dictionary`); CTA principal `Crear mi cuenta gratis` → `https://app.levertools.com/register` y secundario `Iniciar sesión` → `https://app.levertools.com/login`; precio Gratis; dominio `www.levertools.com`. Sin testimonios, logos ni cifras inventadas.
- **i18n**: provider propio con detección (`?lang=` → `localStorage` → `navigator.language` → `es`), persistencia, actualización de `<html lang>`, `<title>`, `meta description` y `og:locale`. Verificado ES/EN/PT en escritorio (1440/1280) y móvil (390) sin overflow horizontal.
- **Capturas reales**: `scripts/capture-screenshots.mjs` (playwright-core con Chrome instalado + sharp) contra la app local con backend PGlite y datos demo; landing del builder generada con IA (DeepSeek) y aplicada al funnel demo para la captura `builder.webp`. Capturas WebP 2160×1350 en `public/screenshots/`: `builder`, `dashboard`, `domains`, `integrations`, `funnels`. `og-image.png` 1200×630 generada desde el hero.
- **SEO/estáticos**: `index.html` con título/description/Open Graph/Twitter/canonical/theme-color y preload de fuentes; `robots.txt`, `sitemap.xml`.
- **Validación**: `npm run typecheck` y `npm run build` en verde (JS 287 KB / 87 KB gzip, CSS 45 KB / 8.6 KB gzip); comprobado con Playwright: enlaces de registro/login (5+5), pestañas de galería, acordeón FAQ, cambio de idioma y persistencia, menú móvil y ausencia de errores de consola.

### Creación del proyecto y documentación inicial

- Documentación en `docs/`: `README.md`, `brief.md` (objetivo, público, problema/solución, oferta **Gratis**, CTA a `app.levertools.com/register` y `/login`, dominio `www.levertools.com`, estructura de secciones), `design.md` ("Consola nocturna", tokens, tipografía self-hosted, momento de firma, capturas reales, accesibilidad, SEO) e `i18n.md` (español por defecto, inglés y portugués).
- Skills copiadas a `.opencode/skills/` desde `Front/.opencode/skills` (`frontend-design`, `spectacular-ui`, `impeccable`, `responsive-design`, `microinteractions`, `frontend-performance`, `react-best-practices`, `clean-code`, `ui-ux-design`) y `Backend/content/skills` (`sales-landing-copywriting`, `landing-art-direction`, `funnel-landing-structure`, `landing-conversion-audit`, `taste-frontend`, `emil-design-eng`, `iconography-system`, `impeccable-design`).
