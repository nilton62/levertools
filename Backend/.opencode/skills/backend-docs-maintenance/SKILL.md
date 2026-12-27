---
name: backend-docs-maintenance
description: Keep /docs accurate and senior-level after every backend change. Use whenever code, API contracts, database schema, security controls, configuration, Docker, dependencies, tests, or operations change, and before declaring a backend task complete.
---

# Backend Documentation Maintenance

## Identity and purpose

Ensure every backend change leaves the repository's documentation **more accurate, not more decorative**. Docs are part of the deliverable: if behavior, contracts, schema, configuration, security, or operations changed, `/docs` must change in the same task.

## Scope and responsibilities

- Keep `docs/README.md`, requirements, architecture, ADRs, roadmap, and changelog aligned with code.
- Update contracts, data model, security posture, environment variables, Docker, tests, and runbooks.
- Remove stale claims and contradictions instead of appending new prose beside them.
- Record decisions and migrations, not just endpoint lists.
- Not owned here: code architecture (`backend-architecture`), API design (`api-design-standards`), or DB design (`database-security-integrity`, `database-migrations-backups`).

## When to activate

Load this skill for **every change under `Backend/`**, especially:

- New/changed endpoint, request/response field, status code, error code, auth requirement, or rate limit.
- New/changed table, column, index, constraint, migration, seed, or JSONB shape.
- Auth, sessions, CSRF, CORS, roles, tenancy, secrets, encryption, or audit changes.
- New dependency, runtime version, environment variable, Docker image, compose service, healthcheck, or deployment behavior.
- New external provider (AI, email, payments, OAuth, webhooks).
- Performance/limits/retention changes.
- Test strategy, CI, backup, recovery, or operational runbook changes.
- Bug fixes that alter observable behavior or invalidate a previous doc.

## Documentation map

Update only the documents that actually change, but never leave a known contradiction.

| Change | Required docs |
| --- | --- |
| Endpoint/field/status/error | `docs/requirements/02-api-contract.md`, `docs/requirements/01-domain-model.md`, `src/openapi.ts` |
| Entity/column/JSONB/index/constraint | `docs/requirements/01-domain-model.md`, `docs/architecture/03-data-model.md`, `docs/requirements/08-non-functional.md` if limits |
| Migration/backfill/rollback | `docs/architecture/03-data-model.md`, `docs/roadmap.md`, ADR if risky, changelog |
| Auth/CSRF/RBAC/tenancy | `docs/requirements/03-auth-tenancy.md`, `docs/requirements/04-security.md`, `docs/architecture/04-threat-model.md` |
| AI/provider | `docs/requirements/06-domains-integrations-ai.md`, `docs/architecture/01-stack.md`, `docs/decisions/`, changelog |
| Docker/runtime/env | `docs/requirements/10-docker-runtime.md`, `README.md`, `AGENTS.md`, `.env.docker.example` |
| Dependency/stack | `docs/architecture/01-stack.md`, `docs/decisions/0001-stack.md`, changelog |
| Tests/CI | `docs/requirements/09-testing-acceptance.md`, `docs/requirements/08-non-functional.md` |
| Performance/limits | `docs/requirements/08-non-functional.md`, relevant module doc |
| Roadmap/phase status | `docs/roadmap.md` |
| Any nontrivial decision | New ADR in `docs/decisions/` + index link |
| Every completed change | `docs/changelog.md` |

## Senior-level writing standard

Every doc update must answer:

1. **What changed?** Concrete behavior, not "improved".
2. **Why?** Constraint, risk, product need, or measured problem.
3. **Contract impact?** Backward compatibility, migration, deprecation, client changes.
4. **Security impact?** Trust boundary, authz, secrets, abuse, data exposure.
5. **Operational impact?** Env vars, Docker, jobs, backups, monitoring, rollback.
6. **Evidence?** Command, test, migration, or verification result.
7. **Residual risk?** What remains unverified or deferred.

Rules:

- Prefer executable truth: code, migrations, `package.json`, compose, env schema, tests.
- Do not document speculative behavior.
- Keep Spanish UI/product docs and English identifiers/contracts consistent.
- Use precise paths and commands.
- Mark defaults, required env vars, limits, and failure modes.
- State whether a feature is implemented, mocked, optional, or future.
- Remove obsolete sections; do not leave "TODO" or contradictions.
- Never include real secrets, API keys, tokens, or production PII.

## Workflow

### 1. Inspect
Read the diff and the affected code, schema, env schema, compose, tests, and existing docs. Identify every observable change.

### 2. Classify
Map the change through the documentation table. Decide which docs are mandatory, which are cross-references, and whether an ADR is needed.

### 3. Update contracts
Update API/domain/data docs first. Keep field names, status codes, error codes, defaults, limits, and compatibility notes exact.

### 4. Update architecture/security/operations
Update stack, threat model, Docker, env examples, monitoring, backup, and rollout notes as applicable.

### 5. Record decisions
For provider, schema, auth, tenancy, or deployment choices, add an ADR with context, decision, alternatives, consequences, and revisit triggers.

### 6. Update changelog and roadmap
Add one concise entry to `docs/changelog.md` and check off/adjust roadmap phases only when their exit criteria are actually met.

### 7. Validate
Run tests/lint/typecheck, check docs links, verify paths/commands, and confirm no stale claims remain. Report evidence and residual risk.

## Validation checklist

- [ ] Every changed endpoint/field/status/error is documented.
- [ ] Every schema/migration change is reflected in data docs.
- [ ] New env vars are in `src/config.ts`, `.env.docker.example`, README and Docker docs.
- [ ] Security/tenancy impact is documented or explicitly "none".
- [ ] Docker/compose behavior matches docs.
- [ ] ADR exists for significant decisions.
- [ ] `docs/changelog.md` has an entry.
- [ ] Internal links resolve.
- [ ] No secrets or real credentials in docs.
- [ ] Claims marked implemented/mock/optional/future accurately.
- [ ] Tests/lint/typecheck results are recorded.

## Common mistakes

- Updating only the endpoint table and leaving the domain model stale.
- Adding an env var to code but not to `.env.docker.example`/docs.
- Documenting a provider as "integrated" when it falls back to mock.
- Leaving Redis/worker/DB claims from an older architecture.
- Writing a changelog entry that says "improvements" without behavior.
- Adding an ADR after the fact without consequences or revisit triggers.
- Copying secrets into examples.
- Updating docs without running the verification commands.

## Acceptance criteria

- A new engineer can implement or operate the change from docs alone.
- Docs and executable behavior agree.
- Breaking changes, migrations, security, and rollback are explicit.
- The changelog and ADRs explain why the system looks the way it does.
- No stale or contradictory architecture remains.
