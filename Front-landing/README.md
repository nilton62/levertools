# Levertools — Landing (www.levertools.com)

Landing de marketing de **Levertools** en React + Vite + TypeScript + Tailwind CSS v4. Proyecto independiente de `Front/` (app) y del backend. Multidioma: **español (por defecto), inglés y portugués**.

- **Objetivo**: registro o inicio de sesión en la app → `https://app.levertools.com/register` / `https://app.levertools.com/login`.
- **Precio comunicado**: Gratis.
- **Diseño**: "Consola nocturna" (mismo sistema que `Front/`), fuentes self-hosted y capturas reales de la app.
- **Documentación**: [`docs/README.md`](docs/README.md) (`brief.md`, `design.md`, `i18n.md`, `changelog.md`).
- **Skills del proyecto**: `.opencode/skills/` (copiadas de `Front/.opencode/skills` y `Backend/content/skills`).

## Comandos

```bash
npm install
npm run dev          # http://localhost:5173
npm run typecheck    # TypeScript strict
npm run build        # typecheck + build de producción en dist/
npm run preview      # sirve dist/
npm run screenshots  # recaptura capturas reales de la app (requiere Front + Backend demo)
```

## Estructura

```text
Front-landing/
├─ docs/                    # brief, diseño, i18n y changelog
├─ .opencode/skills/        # skills de diseño, copy y conversión
├─ public/
│  ├─ fonts/                # Bricolage Grotesque, Manrope, JetBrains Mono (self-hosted)
│  ├─ screenshots/          # capturas reales de la app (WebP)
│  ├─ favicon.svg, og-image.png, robots.txt, sitemap.xml
├─ scripts/capture-screenshots.mjs
├─ src/
│  ├─ i18n/                 # tipos + diccionarios es.ts, en.ts, pt.ts + provider
│  ├─ content/links.ts      # URLs de la app y metadatos de capturas
│  ├─ components/           # Navbar, Hero, Problem, HowItWorks, Features, Gallery,
│  │                        # UseCases, Pricing, Faq, FinalCta, Footer, ConsoleFrame...
│  ├─ hooks/, styles/theme.css, App.tsx, main.tsx
├─ wrangler.jsonc           # Cloudflare Workers Static Assets (levertools-landing)
└─ index.html
```

## Idiomas

- Selector `ES · EN · PT` en la navbar y footer (y en el menú móvil).
- Persistencia en `localStorage["lt-landing-lang"]`; detección inicial por `?lang=`, luego almacenamiento y `navigator.language`.
- Actualiza `<html lang>`, `<title>`, `meta description` y `og:locale`. Ver [`docs/i18n.md`](docs/i18n.md).

## Capturas reales

`scripts/capture-screenshots.mjs` conduce Chrome instalado (vía `playwright-core`, sin descargar navegador) contra la app local con datos demo y guarda WebP en `public/screenshots/`:

```bash
# 1) Backend local con PGlite + datos demo (desde Backend/)
#    env: NODE_ENV=development DB_DRIVER=pglite PGLITE_DATA_DIR=<dir> SEED_DEMO=true PUBLISH_DRIVER=mock MAIL_TRANSPORT=disabled
#    npx tsx src/db/seed-cli.ts && npx tsx src/server.ts
# 2) Front local (desde Front/): npm run dev
# 3) Capturar (desde Front-landing/): npm run screenshots
```

Capturas actuales: `builder.webp` (landing generada con IA dentro del builder), `dashboard.webp`, `domains.webp`, `integrations.webp`, `funnels.webp`. La imagen social es `public/og-image.png` (1200×630).

## Despliegue en Cloudflare Workers Static Assets

`wrangler.jsonc` define el Worker `levertools-landing` con `assets.directory: ./dist` y fallback SPA.

- **Git integration (Workers Builds)**: Root directory `Front-landing`, build command `npm run build`, deploy command `npx wrangler deploy`.
- **Manual**: `npm run build && npx wrangler deploy` y conectar el dominio personalizado `www.levertools.com`.

No requiere variables de entorno ni secretos de build (todos los enlaces son públicos).
