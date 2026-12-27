# AGENTS.md

## Status

- Backend MVP implemented under `src/` with PostgreSQL, Docker, tests and docs. Redis is optional/future.
- Run locally: `npm run dev`; production build: `npm run build && npm start`.
- Docker: `docker compose up -d --build api`; PostgreSQL is the external `../DB` instance. Never add postgres/redis to `docker-compose.yml`. Redis is optional/future and not part of the current DB-only stack.
- Read `docs/README.md` before changing behavior. The target stack is fixed in `docs/architecture/01-stack.md`; do not substitute libraries without updating the docs/ADR.
- Demo user: `ana@levertools.test` / `lever12345678`.

## Commands

```bash
npm ci
npm run dev
npm run build
npm start
npm run typecheck
npm run lint
npm test
npm run db:migrate
npm run db:seed
npm run db:sync-skills
```

Tests run `npm run build` first and import `dist/` from Vitest; keep that in mind when debugging test-only changes.

## Architecture

- Modular monolith: `src/modules/<feature>` (auth, funnels, domains, integrations, settings, dashboard, ai, public).
- `src/db` owns Kysely, schema and seed. Migrations are idempotent in `src/db/schema.ts`.
- `src/app.ts` wires HTTP, security, sessions, CSRF, CORS and routes; `src/server.ts` owns lifecycle.
- Session is an opaque token in an `HttpOnly` cookie. CSRF is required for cookie-auth mutations; login returns `csrfToken`.
- PGlite is a dev/test fallback only. Production requires `DB_DRIVER=postgres` and `DATABASE_URL`.
- AI landing skills live in `content/skills/` (SKILL.md + catalog.json), sync to PostgreSQL with `npm run db:sync-skills`, and are resolved server-side. Never expose `contentMd` to the frontend.
- Docker runs the API only. PostgreSQL is the separate `../DB` stack.

## Skills

- 19 backend engineering skills live in `.opencode/skills/<skill-id>/SKILL.md`; the directory name is the skill ID.
- Catalog: `backend-skills-catalog.md`.
- Load only the skills relevant to the task; do not load all 19. Run `backend-docs-maintenance` before declaring a backend change complete.

## Frontend contract

The React app in `../Front` is the client and source of truth for routes/shapes. Read `../Front/src/lib/api/client.ts`, `types.ts`, `mocks/handlers.ts` and `../Front/docs/` before changing the API.

- `POST /auth/login`, `/register` → `{ user, workspace, csrfToken }` + session cookie.
- `GET /dashboard`; `GET|POST /funnels`; `GET|PATCH|DELETE /funnels/:id`; `POST /funnels/:id/duplicate|publish`.
- `GET|POST /domains`; `POST /domains/:id/verify`; `PATCH /domains/:id/primary`; `DELETE /domains/:id`.
- `GET /integrations`; `POST /integrations/:id/connect|disconnect`.
- `GET /settings`; `PATCH /settings/profile|workspace|notifications`.
- `GET /ai/skills`; `POST /ai/landing`, `/ai/landing/deepseek`, `/ai/landing/freeform`, `/ai/block`; `POST /public/leads`, `/public/events`; `GET /p/:slug`.
- Freeform: steps use `renderMode: "freeform"`, `artifactId` and `artifactPatches`; the builder renders inside a sandboxed iframe; never inject freeform HTML/JS into the app origin.
- Errors use `{ message, code, requestId }`; keep `message` in Spanish.
- The builder sends the full funnel on `PATCH`; server ignores read-only fields and validates steps/blocks.

## Boundaries

- Treat `../Front` as a read-only contract unless the task explicitly spans both projects.
- Docs and UI copy are Spanish; code identifiers and JSON keys are English.
- Do not commit `.env`, `.env.docker`, `server.log`, `node_modules`, `dist` or `.data`.
- Do not add PostgreSQL to the project compose; use the `../DB` instance. Redis is optional/future.
