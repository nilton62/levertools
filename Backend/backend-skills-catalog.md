# Backend Engineering Skills Catalog

Documentation index for the global OpenCode backend skill ecosystem. This file is **not** a skill and must not be loaded as one. Load individual skills by ID when a task matches their activation conditions.

- OpenCode version verified: **2.5.1**
- Global discovery path: `~/.config/opencode/skills` (`C:\Users\nilto\.config\opencode\skills` on this machine)
- Protocol: each skill is `<id>/SKILL.md` with YAML frontmatter `name` and `description`; the directory name is the skill ID.
- Source of protocol truth: https://opencode.ai/docs/skills/

## Categories

### A. Architecture and engineering

| ID | Responsibility | Activate when |
| --- | --- | --- |
| `backend-architecture` | Module boundaries, dependency inversion, ports/adapters, transactions, scaling, ADRs | New service/domain, restructuring, monolith vs services, coupling review |
| `nodejs-typescript-standards` | Strict TS, ESM, async/errors, cancellation, lifecycle, memory-safe runtime patterns | Writing/reviewing TS, tsconfig, async bugs, shutdown, Node upgrade |
| `clean-code-modular-design` | SOLID, cohesion/coupling, module APIs, refactoring, duplication | Hard-to-change code, leaky modules, abstraction decisions, refactor review |
| `api-design-standards` | REST semantics, status codes, pagination, errors, versioning, idempotency, OpenAPI | Any endpoint change, public API, consistency review |

### B. Security engineering

| ID | Responsibility | Activate when |
| --- | --- | --- |
| `authentication-session-security` | Argon2id, sessions/JWT, cookies, refresh rotation, CSRF, reset, revocation | Login/register/logout, tokens, sessions, password reset, MFA |
| `authorization-access-control` | RBAC/ABAC, ownership, tenant policy, IDOR/BOLA, least privilege | Protected endpoints, roles, sharing, cross-tenant access |
| `http-security-cors-csrf` | CORS, headers/CSP/HSTS, TLS, CSRF, proxies, request limits | Browser origin config, headers, cookies, reverse proxy |
| `rate-limiting-abuse-protection` | Distributed limits, quotas, login throttling, DoS/resource abuse | Auth endpoints, expensive/public APIs, multi-instance abuse |
| `input-validation-injection-defense` | Zod validation, SQL/NoSQL/command injection, XSS, SSRF, traversal, uploads, ReDoS | Any trust boundary, queries, files, outbound URLs |
| `secrets-cryptography-management` | Env validation, secret stores, hashing, AEAD, HMAC, rotation, randomness | Secrets/keys, encryption, tokens, env config, leak response |

### C. Database and data integrity

| ID | Responsibility | Activate when |
| --- | --- | --- |
| `database-security-integrity` | Roles/grants, parameterization, constraints, transactions, locking, audit, deletion guards | Schema/query/permissions, concurrency, destructive operations |
| `database-migrations-backups` | Versioned migrations, expand/contract, backfills, PITR, restore drills, RPO/RTO | Schema change, backfill, deployment, backup/recovery design |
| `saas-multitenancy-isolation` | Tenant context, shared schema/RLS, caches, storage, jobs, reports, exports | SaaS workspaces, tenant-owned data, cross-tenant review |

### D. Performance and operations

| ID | Responsibility | Activate when |
| --- | --- | --- |
| `nodejs-performance-optimization` | Profiling, event loop, memory, N+1, pooling, caching, streaming, load testing | Latency/cost/resource issues, scale planning, large data paths |
| `logging-monitoring-audit` | Pino, correlation IDs, metrics/traces, audit trails, redaction, alerts/SLOs | Observability, incident debugging, audit requirements, log leaks |
| `secure-webhooks-integrations` | HMAC verification, replay, idempotency, retries, OAuth, SSRF-safe delivery | Inbound/outbound webhooks, third-party APIs, OAuth connections |

### E. Testing and quality

| ID | Responsibility | Activate when |
| --- | --- | --- |
| `backend-security-testing` | Authz matrices, IDOR/BOLA, tenancy, CSRF, injection, sessions, SAST/DAST | Security-sensitive changes, pentest prep, vulnerability fixes |
| `dependency-supply-chain-security` | Lockfiles, audits, package health, install scripts, SBOM, provenance, licenses | Adding/upgrading deps, advisories, CI supply-chain hardening |

### F. Documentation and delivery

| ID | Responsibility | Activate when |
| --- | --- | --- |
| `backend-docs-maintenance` | Keep `/docs` contracts, architecture, ADRs, changelog, Docker and operations aligned with code | Every backend change, before declaring it complete |

## Dependency graph

Arrows mean "load the target when the task touches that concern"; skills remain independent.

```text
backend-architecture ──> nodejs-typescript-standards, clean-code-modular-design, api-design-standards
api-design-standards ──> authentication-session-security, authorization-access-control,
                         rate-limiting-abuse-protection, input-validation-injection-defense
authentication-session-security ──> authorization-access-control, http-security-cors-csrf,
                                    rate-limiting-abuse-protection, logging-monitoring-audit
authorization-access-control ──> saas-multitenancy-isolation, database-security-integrity,
                                 backend-security-testing
http-security-cors-csrf ──> authentication-session-security, rate-limiting-abuse-protection
input-validation-injection-defense ──> database-security-integrity, secure-webhooks-integrations
secrets-cryptography-management ──> authentication-session-security, logging-monitoring-audit
database-security-integrity ──> database-migrations-backups, saas-multitenancy-isolation
database-migrations-backups ──> database-security-integrity
saas-multitenancy-isolation ──> authorization-access-control, database-security-integrity
nodejs-performance-optimization ──> database-security-integrity, saas-multitenancy-isolation
logging-monitoring-audit ──> secrets-cryptography-management, database-security-integrity
secure-webhooks-integrations ──> input-validation-injection-defense,
                                 secrets-cryptography-management, rate-limiting-abuse-protection
backend-security-testing ──> all security and data skills it verifies
dependency-supply-chain-security ──> backend-security-testing, secrets-cryptography-management
```

## Recommended combinations

| Task | Load (in order) |
| --- | --- |
| New Node.js service/module | `backend-architecture` → `nodejs-typescript-standards` → `clean-code-modular-design` |
| New REST endpoint | `api-design-standards` → `authorization-access-control` → `input-validation-injection-defense` |
| Login/registration | `authentication-session-security` → `http-security-cors-csrf` → `rate-limiting-abuse-protection` → `logging-monitoring-audit` |
| Multi-tenant feature | `saas-multitenancy-isolation` → `authorization-access-control` → `database-security-integrity` |
| Schema change/migration | `database-migrations-backups` → `database-security-integrity` → `saas-multitenancy-isolation` |
| File upload / external URL fetch | `input-validation-injection-defense` → `http-security-cors-csrf` → `secrets-cryptography-management` |
| Webhook or OAuth integration | `secure-webhooks-integrations` → `input-validation-injection-defense` → `secrets-cryptography-management` |
| Slow endpoint / scaling | `nodejs-performance-optimization` → `database-security-integrity` → `logging-monitoring-audit` |
| Secret handling / encryption | `secrets-cryptography-management` → `authentication-session-security` → `logging-monitoring-audit` |
| Security review / pentest prep | `backend-security-testing` → relevant control skills → `dependency-supply-chain-security` |
| Dependency upgrade/advisory | `dependency-supply-chain-security` → `backend-security-testing` |
| Destructive data operation | `database-security-integrity` → `database-migrations-backups` → `authorization-access-control` |

## Suggested loading order

1. **Structure:** `backend-architecture`, `clean-code-modular-design`, `nodejs-typescript-standards`
2. **Contract:** `api-design-standards`
3. **Identity and access:** `authentication-session-security`, `authorization-access-control`, `saas-multitenancy-isolation`
4. **Data:** `database-security-integrity`, `database-migrations-backups`
5. **Edge and abuse:** `http-security-cors-csrf`, `input-validation-injection-defense`, `rate-limiting-abuse-protection`
6. **Secrets and integrations:** `secrets-cryptography-management`, `secure-webhooks-integrations`
7. **Operations:** `logging-monitoring-audit`, `nodejs-performance-optimization`
8. **Verification:** `backend-security-testing`, `dependency-supply-chain-security`
9. **Delivery:** `backend-docs-maintenance`

Do **not** load all 19 for every task. Start with the primary skill, then load cross-references named in its guidance. `backend-docs-maintenance` is mandatory before calling a backend change complete.

## Shared engineering workflow

Every skill follows the same seven phases, specialized to its domain:

1. **Inspection** — read the code, config, schema, auth, dependencies, and deployment context.
2. **Threat analysis** — identify attack surfaces, trust boundaries, sensitive data, and failure modes.
3. **Design** — choose controls, boundaries, and trade-offs; record decisions.
4. **Implementation** — modular, typed, secure-by-default changes.
5. **Testing** — functional, authorization, integrity, security, and performance evidence.
6. **Audit** — review for vulnerabilities, regressions, coupling, and unnecessary complexity.
7. **Delivery** — document changes, assumptions, residual risks, and verification results.

## Critical safety rules

- Never delete production data without explicit authorization.
- Never execute `DROP` or `TRUNCATE` without explicit authorization.
- Never perform mass deletion without scope verification and authorization.
- Never change production credentials without a controlled rotation plan.
- Never disable security middleware to bypass an error.
- Never remove authentication or authorization checks to make tests pass.
- Never run destructive migrations automatically.
- Never expose secrets in output or logs.
- Never modify unrelated project files during skill installation.

When a destructive action is necessary, explain the impact and request approval before execution.

## Maintenance

- Keep the directory name and frontmatter `name` aligned with the ID.
- Keep descriptions trigger-oriented; they are the only text advertised before loading.
- Update this catalog whenever a skill is added, renamed, or removed.
- Verify discovery after changes by checking the OpenCode skill list or loading a skill by ID.
