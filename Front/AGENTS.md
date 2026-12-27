# AGENTS.md

## Stack and commands

- React 19 + Vite + TypeScript (`strict`) + Tailwind CSS v4.
- Builder AI-first: DeepSeek genera landing libre HTML/CSS/JS; el backend la analiza en bloques detectados y el builder la edita en iframe sandbox. El editor manual de bloques/dnd-kit fue retirado.
- `npm install` — install dependencies.
- `npm run dev` — dev server (http://localhost:5173).
- `npm run build` — typecheck + production build.
- `npm run typecheck` — TypeScript only.
- No lint, test runner, or CI is configured yet. Do not claim commands that are not in `package.json`.
- The app connects to the backend in `../Backend` at `http://localhost:3000` through the Vite `/api` proxy. MSW is not started.

## App structure

- `src/app/` — `App.tsx` routes and `providers.tsx` (QueryClient + auth).
- `src/features/<feature>/` — auth, dashboard, funnels, builder, domains, integrations, settings.
- `src/features/builder/dnd/` — sortables and palette; `src/features/builder/` — inspector, IA, preview.
- `src/render/` — shared `PageRenderer`, block renderer, themes and registry for builder/preview/export.
- `src/export/` — static HTML/CSS/JS export and vanilla runtime.
- `src/components/ui/` — primitives; `src/components/layout/` — AppShell, Sidebar, Topbar.
- `src/lib/api/` — typed client and contracts; `src/mocks/` — MSW fixtures/handlers.
- `src/styles/theme.css` — Tailwind v4 `@theme`; `src/styles/landing.css` — landing page classes/themes.
- `docs/` — product and design source of truth. Read `docs/design/README.md` before UI work.
- `docs/design/sketches/` — original sketches; keep them there, not in `.opencode/skills/` or `public/`.

## Backend

- The frontend connects to `../Backend` (`http://localhost:3000`) via the Vite `/api` proxy.
- Auth uses a `HttpOnly` session cookie and CSRF. The SPA boots with `GET /api/auth/me` and `GET /api/auth/csrf`; mutations send `X-CSRF-Token`. Registro y recuperación usan OTP de 6 dígitos (/verify-email y /reset-password con email + código); no hay tokens en storage ni en la URL.
- If `VITE_API_URL` is set, the API base is that origin; otherwise requests are relative to `/api`.
- Demo login: `ana@levertools.test` / `lever12345678`.
- MSW files in `src/mocks/` are legacy fixtures and are not started by `src/main.tsx`.
- Contracts live in `docs/design/domain-model.md`, `docs/builder/schema.md` and `../Backend/docs/requirements/02-api-contract.md`. Update types and the client together.
- API client: `src/lib/api/client.ts`; do not fetch endpoints directly from components.
- AI landing: the builder calls `POST /api/ai/landing/deepseek`; the backend returns theme + blocks and the builder applies them to the selected step. `/api/ai/landing` remains the generic provider endpoint.
- Static export: `src/export/export-static.ts` uses the same `PageRenderer` in `static` mode and downloads a ZIP with `index.html`, `styles.css`, `runtime.js`, `schema.json`.

## Conventions

- Identidad "Consola nocturna" (ver `DESIGN.md`): negro grafito + hueso + oro claro (`rgb(246 214 98)`) como única señal de acción. Usa solo tokens semánticos (`bg-bg`, `bg-elevated`, `bg-surface`, `text-text`, `text-muted`, `border-border`, `bg-primary`, `text-on-primary`…). Prohibido hardcodear hex/HSL, `slate-*`, `sky-*`, `white/*`, gradientes, glass y glows en la app.
- Mundo oscuro único: el builder y la vista previa usan los mismos tokens globales; `.darkroom` marca el builder y los modales portados desde él usan `theme="darkroom"`. La landing generada es la única superficie clara del canvas.
- Fuentes self-hosted en `public/fonts`: Bricolage Grotesque (titulares y cifras), Manrope (UI y cuerpo), JetBrains Mono (datos). No cargar fuentes externas ni volver a serif editorial/Inter.
- Toda pantalla o componente de UI debe cargar `spectacular-ui` + `frontend-design` y pasar la crítica de `impeccable` antes de darse por terminada.
- Builder is fullscreen and rendered outside `AppShell`; it has its own topbar and autosave.
- Freeform steps use `renderMode: "freeform"`, `artifactId`, `artifactPatches` and `freeform`; the HTML/JS nunca se inyecta en el DOM de la app.
- Old block-based steps are legacy read-only; el builder fuerza generaci?n IA para editarlos.
- Any builder change requires `docs/builder/changelog.md` plus the affected builder docs, using the `builder-change-docs` skill.
- Client route protection is UX only. Real authorization must be enforced by the backend.
- Follow `react-best-practices` for components/hooks, `clean-code` for structure, `ui-ux-design` and `responsive-design` for flows/layout.
- Skill ownership: put each rule in its owning skill and cross-reference it from the others instead of duplicating it.

## Skills

- `spectacular-ui` — dirección de arte, composición, firma visual y protocolo de pulido de toda la app.
- `frontend-design` — tokens, tipografía, color y especificaciones visuales de componentes (Consola nocturna).
- `impeccable` — toolkit instalado (comandos de diseño, crítica y detector anti-slop; telemetría off).
- `ui-ux-design` — IA, navigation, flows, states, microcopy.
- `microinteractions` — durations/easing, transitions, feedback, reduced motion.
- `responsive-design` — breakpoints, fluid layout, responsive components.
- `frontend-performance` — Core Web Vitals, bundles, assets, runtime.
- `web-app-security` — auth, sessions, validation/XSS, CSRF, CSP.
- `frontend-testing` — component/integration/E2E, RTL, MSW, Playwright.
- `clean-code` — naming, modules, errors, refactoring, review.
- `react-best-practices` — React/TypeScript component APIs and hooks.
- `builder-change-docs` — every builder change must update `docs/builder/changelog.md`, affected docs and ADRs.
