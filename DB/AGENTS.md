# AGENTS.md

## State

- This folder has no application source code: it contains the PostgreSQL engineering skills under `.opencode/skills/`. There is no `package.json`, test suite, CI, or git repository here.
- Do not run `npm` or `git` from this directory, and do not scaffold a parallel backend/migration system. The executable database layer is in `../Backend`.

## Where database work lives

Read `../Backend/AGENTS.md`. Run database commands from `../Backend`:

```bash
npm ci
npm run db:migrate   # migrate; also seeds when SEED_DEMO=true (default in dev)
npm run db:seed      # migrate, then seed the demo workspace
npm test             # builds, then Vitest; integration uses in-memory PGlite
npm test -- tests/integration/api.test.ts   # single file (pretest still builds)
```

- Schema SQL: `../Backend/src/db/schema.ts` (`schemaSql`).
- Runner: `../Backend/src/db/migrate.ts`; called at app startup and by both DB CLIs.
- Seeds/demo data: `../Backend/src/db/seed.ts`.

## Migration gotchas

- `runMigrations` applies one ID, `001_schema`, and returns early once it is recorded in `schema_migrations`. `schemaSql` uses `CREATE TABLE IF NOT EXISTS`, so editing it will not alter an existing database. Add a new idempotent SQL step/ID in `migrate.ts` instead.
- `rlsSql` is exported from `schema.ts` but never executed. The live schema has no RLS and no composite `(workspace_id, ...)` foreign keys; isolation is application-level via `workspace_id` filters. Do not assume DB-enforced tenancy.
- `../Backend/docs/architecture/03-data-model.md` is a target design, not the current schema. Verified drift: `funnel_steps.blocks` vs `page_schema`, `notification_preferences` exists only in code, `email_verification_tokens` only in docs, RLS not applied.

## Runtime

- PostgreSQL is an external service. Never add postgres/redis services to `../Backend/docker-compose.yml`.
- With no `DATABASE_URL`, dev/test fall back to PGlite (`.data/pglite`; tests use `memory://`). Production requires `DB_DRIVER=postgres` plus `DATABASE_URL`.
- Backend integration tests use PGlite. For RLS, extensions, concurrency, or migration proof, use real PostgreSQL per `postgresql-testing-schema-validation`.
- PostgreSQL skills: `.opencode/skills/` (16 skills). Catalog: `.opencode/postgresql-skills-catalog.md`. Production checklist: `.opencode/postgresql-database-design-checklist.md`.
- Docker DB requirements: `docs/README.md`, `docs/requirements/01-postgresql-docker.md`, and `docs/requirements/02-retirar-redis.md`. Redis is out of scope for the DB stack.
- Local DB stack is implemented in `docker-compose.yml` (PostgreSQL 19.0, named volume `lever_pgdata`); Redis was removed and the API runs DB-only without the worker.
- Implemented schema reference: `docs/architecture/01-data-model.md`; the executable source is `../Backend/src/db/schema.ts`.
- Backend-specific DB skills also exist at `../Backend/.opencode/skills/database-migrations-backups/` and `database-security-integrity/`.
