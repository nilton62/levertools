# Levertools — Front

Interfaz del SaaS Levertools: funnels, landing builder con asistente IA, dominios, integraciones y settings. Está conectada al backend de `../Backend` con cookies `HttpOnly`, CSRF y PostgreSQL.

## Stack

- React 19 + Vite + TypeScript (`strict`)
- Tailwind CSS v4
- React Router
- TanStack Query
- React Hook Form + Zod
- Lucide React
- JSZip (export estático)
- MSW (solo fixtures legacy; no se inicia por defecto)

## Requisitos

- Node.js 20+ (probado con Node 26)
- npm
- Backend en `http://localhost:3000` (ver `../Backend/README.md`)
- PostgreSQL/DB del backend levantado

## Comandos

```bash
npm install
npm run dev        # http://localhost:5173 (proxy /api -> localhost:3000)
npm run build      # typecheck + build de producción
npm run typecheck
```

No hay lint ni test runner configurados todavía.

## Backend

El frontend usa `/api` relativo. En desarrollo, Vite hace proxy de `/api` a `http://localhost:3000` para mantener cookies same-origin. En producción, la API debe compartir origen o configurarse `VITE_API_URL`.

- Auth: cookie de sesión `HttpOnly` + token CSRF en memoria.
- Registro y recuperación usan códigos OTP de 6 dígitos enviados por Resend: `/register` devuelve `202 verification_required`, la sesión se crea en `/verify-email`, y `/reset-password` usa `{email, code, password}`.
- Al cargar la SPA se llama `GET /api/auth/me` y `GET /api/auth/csrf`.
- Las mutaciones envían `X-CSRF-Token`.
- `401` limpia la sesión y redirige a login; `403 email_not_verified` redirige a `/verify-email`.
- Si `VITE_API_URL` está definido, se usa como base de la API.
- Despliegue de producción: Cloudflare Workers Static Assets mediante `wrangler.jsonc` (`npm run build` y `wrangler deploy` con `VITE_API_URL=https://api.levertools.com`).

## Credenciales demo

```text
Email:    ana@levertools.test
Password: lever12345678
```

También puedes usar el botón **“Usar credenciales demo”** en el login.

## Qué está implementado

- Register, verificación de email OTP, login, logout, restauración de sesión, recuperación y reset de contraseña por código reales.
- App shell responsive con sidebar, topbar y drawer móvil.
- Dashboard con KPIs, Top Funnels y actividad desde PostgreSQL.
- Funnels: búsqueda, filtros, crear, duplicar, eliminar y publicar.
- Builder fullscreen: pasos, bloques, inspector, autosave, undo/redo y preview.
- Drag and drop con dnd-kit: reordenar pasos/bloques y arrastrar desde la paleta.
- Asistente IA conectado al backend con DeepSeek: prompt → landing con tema, copy y bloques.
- Temas de landing: aurora, minimal, neon, editorial y product.
- Export estático: ZIP con `index.html`, `styles.css`, `runtime.js` y `schema.json`.
- Domains: crear subdominios de `levertools-sand.website` sin DNS, agregar dominio apex/www con registros DNS CloudFront reales (CNAME www, ALIAS/TXT apex, TXT de verificación), verificar con estado y auto-polling, marcar principal y eliminar.
- Publicación: el builder elige dominio/subdominio y muestra la URL real de CloudFront (`*.levertools-sand.website` o `https://www.cliente.com`).
- Integrations: catálogo, filtros, conectar/desconectar en modo mock del backend.
- Settings: perfil, workspace, notificaciones, seguridad y sesiones.
- Tokens de marca, presets y estilos por bloque en el builder.

## API

El cliente tipado está en `src/lib/api/` y consume el contrato de `../Backend`.

- Auth: `POST /api/auth/login`, `/register`, `/verify-email`, `/verify-email/resend`, `/logout`, `GET /api/auth/me`, `/csrf`, `/forgot-password` y `/reset-password`.
- Datos: funnels, dashboard, domains, integrations, settings y AI.
- Sesión: cookie `HttpOnly`; las mutaciones requieren `X-CSRF-Token`.
- El boot de la SPA llama `/auth/me` y `/auth/csrf`.
- Los mocks de `src/mocks/` quedan como fixtures legacy; MSW no se inicia.

## Estructura

```text
src/
├── app/            # rutas y providers
├── components/     # UI primitives y layout
├── features/       # auth, dashboard, funnels, builder, domains, integrations, settings
├── lib/            # api, cn, format
├── mocks/          # MSW fixtures/handlers legacy
├── styles/         # Tailwind theme + tokens
└── main.tsx
```

## Documentación

- Índice: `docs/README.md`
- Builder: `docs/builder/README.md`
- Diseño y pantallas: `docs/design/README.md`
- Contrato de dominio: `docs/design/domain-model.md`
- Contrato API del backend: `../Backend/docs/requirements/02-api-contract.md`
- ADRs: `docs/design/decisions/`

## Pendiente

- Subida de imágenes a `/api/uploads` (hoy se usa URL remota).
- Export de un funnel completo con varios pasos (hoy se exporta la landing seleccionada).
- Publicación estática/CDN y dominios reales en producción.
- OAuth real de integraciones.
- Tests con Vitest/RTL/Playwright, lint, formateo y CI.
