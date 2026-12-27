---
name: saas-multitenancy-isolation
description: Design and review multi-tenant isolation across databases, repositories, caches, object storage, jobs, reports, and exports. Use when building SaaS workspaces, adding tenant-scoped data, implementing RLS, or investigating cross-tenant leakage.
---

# SaaS Multitenancy and Isolation

## Identity and purpose

Guarantee that every read, write, cache entry, file, job, and report is scoped to the correct tenant. Tenant isolation is a correctness and security property, not a filter added at the end.

## Scope and responsibilities

- Tenant resolution, membership validation, and tenant context propagation.
- Data isolation models: shared schema + `tenant_id`, schema-per-tenant, database-per-tenant.
- Tenant-aware repositories, composite keys, and RLS as defense in depth.
- Cache, storage, search, analytics, exports, and background job isolation.
- Cross-tenant leakage testing.
- Not owned here: role policy details (`authorization-access-control`), migration mechanics (`database-migrations-backups`), or general DB privileges (`database-security-integrity`).

## When to activate

- Adding a tenant-owned entity, query, endpoint, cache, file, or job.
- Designing workspace/org membership or invitations.
- Implementing PostgreSQL RLS or a tenant-aware repository.
- Building reports, exports, analytics, or admin tooling.
- Investigating data appearing in the wrong workspace.

## Engineering principles

1. **Tenant context comes from authenticated server state**, never from a request body, query string, or arbitrary header.
2. **Every tenant-owned row carries `tenant_id`** and every query constrains it, even when IDs are globally unique.
3. **Defense in depth:** application scoping + composite constraints + optional RLS.
4. **Make cross-tenant references impossible**, not merely discouraged, via composite foreign keys.
5. **Isolate every side channel:** cache keys, object paths, search indexes, queues, logs, metrics labels, and exports.
6. **Admin access is explicit and audited**, not an implicit bypass.
7. **Test with at least two tenants** for every sensitive flow.

## Detailed implementation rules

### Tenant resolution and membership

```ts
interface TenantContext {
  tenantId: string;
  userId: string;
  roles: Role[];
}

async function resolveTenant(req: Request): Promise<TenantContext> {
  const session = await sessions.requireValid(req); // server-side session
  const membership = await memberships.find(session.userId, session.activeTenantId);
  if (!membership) throw new ForbiddenError();
  return { tenantId: membership.tenantId, userId: session.userId, roles: membership.roles };
}
```

- Store the active tenant in the server-side session or derive it from a verified membership, not from `?tenantId=`.
- If a tenant-switch header/route is supported, verify membership before accepting it and never trust it alone.
- Invitations must bind the invited email/user, tenant, role, and expiry; accept only once.
- Personal workspaces are still tenants; do not special-case isolation away.

### Data isolation models

| Model | Pros | Cons |
| --- | --- | --- |
| Shared schema + `tenant_id` | Simple, efficient, easy migrations | One missing filter leaks data; needs RLS/tests |
| Schema per tenant | Stronger logical separation | Migration fan-out, connection/search_path complexity |
| Database per tenant | Strongest isolation, per-tenant restore | Operational cost, cross-tenant analytics hard |

Default to shared schema with strict scoping for most SaaS. Choose schema/database per tenant for regulatory, noisy-neighbor, or per-tenant restore requirements, and document the trade-off.

### Composite keys and constraints

Use composite uniqueness/foreign keys so a child cannot reference a parent in another tenant:

```sql
CREATE TABLE funnels (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  slug text NOT NULL,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, slug)
);

CREATE TABLE funnel_steps (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  funnel_id uuid NOT NULL,
  FOREIGN KEY (tenant_id, funnel_id) REFERENCES funnels (tenant_id, id) ON DELETE CASCADE
);
```

- Prefer globally unique IDs (UUID/ULID) but still scope queries.
- Avoid sequential IDs that reveal volume and ease enumeration.
- Index `(tenant_id, ...)` for common access paths.

### PostgreSQL RLS (defense in depth)

```sql
ALTER TABLE funnels ENABLE ROW LEVEL SECURITY;
ALTER TABLE funnels FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON funnels
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
```

- Set the tenant per transaction with `SELECT set_config('app.tenant_id', $1, true)` (transaction-local); never `SET` session-wide on a pooled connection without reset.
- `FORCE ROW LEVEL SECURITY` is required for table owners to be subject to policies; the app must not run as a superuser or `BYPASSRLS` role.
- Missing setting should deny, not match everything; test the unset case.
- RLS does not replace application authorization; it is a backstop. Load `authorization-access-control` and `database-security-integrity`.

### Tenant-aware repositories

- Make the tenant ID a required first argument on every method; avoid optional tenant filters.
- Do not expose a generic `findById` that omits tenant scope.
- For batch operations, verify all IDs belong to the tenant and fail atomically rather than silently dropping others.
- For joins, constrain both sides by tenant.
- For raw SQL, include `tenant_id` in every predicate and in `INSERT`/`UPDATE` `WITH CHECK` paths.

### Cache isolation

- Prefix every key with tenant ID (and user ID where relevant): `t:{tenantId}:funnel:{id}`.
- Never cache a response under a key that omits tenant/actor scope.
- Invalidate by tenant/version; avoid wildcard scans in production.
- Caches are not authorization: re-check after a miss and on sensitive operations.
- Do not cache permission decisions across tenants or after revocation without a policy version.

### Storage and files

- Store objects under a tenant prefix: `tenants/{tenantId}/uploads/{uuid}`.
- Do not trust user filenames; generate keys.
- Signed URLs must be short-lived, scoped to one object, and issued only after authorization.
- Bucket policies must not allow cross-tenant listing; disable public access by default.
- Downloads served through the app must re-check tenant/resource ownership.

### Jobs, queues, and events

- Every message includes `tenantId` and the actor/context needed for authorization; validate it against the database, not the payload alone.
- Idempotency keys are tenant-scoped: `(tenant_id, idempotency_key)`.
- Workers must not use a global "current tenant" variable; pass context explicitly.
- Dead-letter queues and retries must preserve tenant context and avoid cross-tenant payload logging.
- Scheduled jobs iterate tenants explicitly with per-tenant failure isolation.

### Reports, exports, analytics, and search

- Apply tenant filters at the source query, not after aggregation.
- Exports must be generated per tenant and access-controlled; do not reuse a cached global export.
- Search indexes include tenant ID and filter on it; verify index-level isolation if using a shared cluster.
- Metrics labels must not include unbounded tenant IDs if that causes cardinality issues; use aggregated labels or separate audit data.

## Security requirements

- **Never trust `tenant_id` from the frontend.**
- **Derive tenant context from authenticated and authorized server-side context.**
- **Validate tenant ownership in every relevant query.**
- **Prevent cross-tenant data leakage.**
- **Protect reports, exports, uploads, caches, and background jobs.**
- Return `404` rather than confirming another tenant's resource when existence is sensitive.
- Do not let platform admins bypass tenant boundaries without explicit, audited break-glass access.
- Log tenant ID in audit events, not as an untrusted client claim.

## Correct implementation patterns

**Tenant-scoped query and authorization**

```ts
const funnel = await db.oneOrNone(
  "SELECT * FROM funnels WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL",
  [funnelId, ctx.tenantId],
);
if (!funnel) throw new NotFoundError("funnel");
if (!can(ctx, "funnel:read", funnel)) throw new ForbiddenError();
```

**Tenant-prefixed cache**

```ts
const key = `t:${ctx.tenantId}:funnel:${funnelId}:v${schemaVersion}`;
```

## Anti-patterns and forbidden practices

- `WHERE id = $1` without a tenant predicate in a shared schema.
- Reading `tenantId` from `req.body`, `req.query`, or an unverified header.
- Optional tenant filters or a repository that "defaults" to all tenants.
- RLS enabled but the app connects as owner/superuser/`BYPASSRLS`.
- `SET app.tenant_id` on a pooled connection without `SET LOCAL`/reset.
- Cache keys without tenant scope, or one global cache for all workspaces.
- Public bucket listing or signed URLs that do not verify ownership at issuance.
- Background jobs using a global tenant variable or trusting payload tenant IDs without a DB check.
- Cross-tenant joins that only filter one side.
- Exports/analytics queries that aggregate before filtering.

## Step-by-step workflow

### Phase 1 — Inspection
Map tenant-owned tables, queries, caches, storage, queues, reports, and admin paths. Identify how tenant context is resolved and where it is optional.

### Phase 2 — Threat analysis
Model horizontal access (tenant A → B), ID substitution, batch/export leakage, cache poisoning, job replay, and admin bypass. Consider shared search/replica lag.

### Phase 3 — Design
Choose the isolation model, tenant context propagation, composite keys, RLS policy, cache/storage key schemes, and job payload contract. Document admin access.

### Phase 4 — Implementation
Add tenant columns/constraints, scoped repositories, context middleware, RLS, prefixed caches, storage policies, and explicit job context.

### Phase 5 — Testing
Run every critical flow with two tenants and multiple roles; test batch/export/download; test RLS unset; test jobs with forged tenant IDs; test cache separation.

### Phase 6 — Audit
Search for unscoped queries, `findById`, cache keys without tenant, public buckets, and global state. Attempt cross-tenant requests manually.

### Phase 7 — Delivery
Document the isolation model, RLS setup, key schemes, admin access, and residual risks. Record the tests that prove isolation.

## Validation checklist

- [ ] Tenant context is derived from the session and verified membership.
- [ ] Every tenant-owned query includes `tenant_id`.
- [ ] Composite FKs prevent cross-tenant references.
- [ ] RLS is enabled/forced where used, with a non-bypass role.
- [ ] Cache keys include tenant scope and a version.
- [ ] Storage paths and signed URLs are tenant-scoped.
- [ ] Jobs carry and revalidate tenant context.
- [ ] Reports/exports/search filter before aggregation.
- [ ] Two-tenant tests cover read/write/delete/list/batch/export.

## Testing requirements

- Cross-tenant read/update/delete/list tests for every resource.
- ID substitution and nested-resource tests.
- Batch endpoint mixed-tenant tests (must fail, not partially leak).
- RLS tests with unset/wrong tenant and owner role.
- Cache key isolation tests.
- Job payload tampering tests.
- Export/download authorization tests.

## Common mistakes

- Assuming UUIDs are unguessable enough to skip tenant filters.
- Filtering the parent but not the child in a join.
- Forgetting soft-deleted rows in isolation tests.
- Using a shared cache key for "public" data that is actually tenant-specific.
- Enabling RLS but connecting as the table owner without `FORCE`.
- Setting tenant context outside a transaction on a pooler.
- Logging the client-supplied tenant header instead of the verified tenant.
- Testing only with one tenant and calling it isolation.

## Acceptance criteria

- No API, job, cache, file, or report can cross a tenant boundary.
- Tenant context is always server-derived and explicit.
- Database constraints/RLS provide a second layer of defense.
- Isolation is proven by automated two-tenant tests.
- Admin access is scoped, audited, and documented.

## References

- PostgreSQL RLS: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- OWASP API Security Top 10: https://owasp.org/API-Security/editions/2023/en/0x00-header/
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- Cross-reference: `authorization-access-control`, `database-security-integrity`, `database-migrations-backups`, `backend-security-testing`.
