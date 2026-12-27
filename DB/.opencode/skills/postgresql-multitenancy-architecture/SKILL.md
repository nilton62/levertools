---
name: postgresql-multitenancy-architecture
description: Use when designing or reviewing multi-tenant PostgreSQL for SaaS, including shared-schema tenant columns, schema-per-tenant trade-offs, composite tenant keys, Row Level Security policies, tenant-safe indexes, and cross-tenant leak prevention. Pairs with postgresql-database-security and postgresql-testing-schema-validation.
---

# PostgreSQL Multitenancy Architecture

## Mission

Make tenant boundaries explicit and enforceable. A tenant identifier supplied by a client is untrusted input; tenant context must come from authenticated server-side authorization and be applied consistently to every read and write.

## Use this skill when

- Designing a SaaS database with organizations, workspaces, accounts, or tenants.
- Choosing between shared schema, schema-per-tenant, and database-per-tenant.
- Adding tenant-aware keys, unique constraints, foreign keys, or indexes.
- Designing or reviewing Row Level Security.
- Investigating a possible cross-tenant data leak.
- Planning migrations, backups, or jobs in a multi-tenant system.

Always pair with `postgresql-database-security` for roles and privileges, and `postgresql-testing-schema-validation` for isolation tests.

## Required inputs

- Tenant model and hierarchy (organization, workspace, account, project).
- Authentication and authorization source of tenant context.
- Isolation, regulatory, and residency requirements.
- Expected tenant count, data volume, and noisy-neighbor risks.
- Connection pooling mode and application session assumptions.
- Target PostgreSQL version from `SHOW server_version_num`.

## Tenancy models

| Model | Isolation | Operations | Use when |
| --- | --- | --- | --- |
| Shared database, shared schema, `tenant_id` column | Logical, enforced by code/RLS | Simplest migrations and pooling; noisy neighbors possible | Most SaaS products |
| Shared database, schema per tenant | Stronger namespace isolation | Many schemas complicate migrations, connections, backups, and monitoring | Moderate tenant count, strong per-tenant customization |
| Database per tenant | Strongest isolation | Highest operational cost; migrations and backups per database | Regulatory or large-enterprise isolation |

Do not choose schema- or database-per-tenant by default. Choose shared schema with explicit tenant keys and RLS unless the requirements justify the operational cost.

## Shared-schema rules

- Every tenant-owned table has a `tenant_id` (or `workspace_id`) column, `NOT NULL`, with a foreign key to the tenant table.
- The tenant column is part of unique constraints and relationships where cross-tenant collisions are possible:
  - `UNIQUE (tenant_id, slug)`
  - `UNIQUE (tenant_id, external_id)`
  - `FOREIGN KEY (tenant_id, user_id) REFERENCES memberships (tenant_id, user_id)`
- Indexes used by tenant-scoped queries normally lead with `tenant_id`, for example `(tenant_id, created_at DESC)`.
- Do not rely on a globally unique `slug` or `email` when the business identity is per tenant.
- Derive `tenant_id` from the authenticated session or a trusted server-side mapping, never from a request body or query parameter alone.
- Validate that every referenced row belongs to the same tenant before writing; composite foreign keys are stronger than application checks.
- Shared lookup tables must be explicitly global; document why they are not tenant-scoped.

## Row Level Security

RLS is defense in depth, not a replacement for authorization or correct queries.

```sql
ALTER TABLE funnels ENABLE ROW LEVEL SECURITY;
ALTER TABLE funnels FORCE ROW LEVEL SECURITY;

CREATE POLICY funnels_tenant_isolation ON funnels
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
```

Key rules:

- `ENABLE` alone does not restrict the table owner. Use `FORCE ROW LEVEL SECURITY` when the owner must also be restricted.
- Superusers and roles with `BYPASSRLS` bypass policies. The application role must not have `BYPASSRLS` or superuser.
- Set the tenant context per transaction with `SELECT set_config('app.tenant_id', $1, true)`. The `true` makes it transaction-local and safe for pooling.
- Do not use a session-level `SET` behind a transaction pooler; it can leak across clients.
- Policies apply to `SELECT`, `INSERT`, `UPDATE`, and `DELETE`; `WITH CHECK` validates new/changed rows.
- Separate policies can be clearer than one `FOR ALL` policy, especially when reads and writes differ.
- A policy expression that calls a function can hide cost and permissions; prefer simple, indexed predicates.
- Test policies as the actual application role, not as a superuser. See `postgresql-testing-schema-validation`.

### Policy patterns

```sql
-- Read only rows for the current tenant
CREATE POLICY funnels_select ON funnels
  FOR SELECT
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- Allow inserts only into the current tenant
CREATE POLICY funnels_insert ON funnels
  FOR INSERT
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- Allow updates only within the current tenant and prevent tenant reassignment
CREATE POLICY funnels_update ON funnels
  FOR UPDATE
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
```

- A missing `WITH CHECK` on `UPDATE` can allow moving a row to another tenant.
- A `SELECT` policy does not automatically protect a joined table; every table needs its own policy.
- Views and functions can bypass or obscure policies; review them explicitly.
- `SECURITY DEFINER` functions run with the owner's privileges; set a safe `search_path` and review RLS implications.

## Cross-tenant leak surfaces

Check all of these:

- Joins that filter only one side by tenant.
- Aggregates and reports that omit the tenant predicate.
- `UPDATE`/`DELETE` by a globally unique ID without tenant scope.
- Bulk imports and CSV exports.
- Background jobs and queue workers that process multiple tenants.
- Admin panels and support tools with elevated roles.
- Materialized views and caches that mix tenants.
- Full-text search, suggestions, and "similar items" endpoints.
- Error messages and logs that expose another tenant's identifiers.
- Foreign keys that allow a row to reference another tenant's parent.

Defense in depth: tenant-scoped queries + composite keys + RLS + tests. No single layer is sufficient.

## Connection pooling and RLS

- Use transaction-local tenant context (`set_config(..., true)`) so pooled connections do not retain a tenant.
- Ensure the application sets context at the start of every transaction that touches tenant data.
- Do not cache a connection with a tenant context across requests.
- If using PgBouncer transaction mode, verify `SET`/`set_config` behavior and prepared statement compatibility.
- Keep a separate migration/admin role that does not depend on tenant context, and protect it.

## Jobs and background processing

- A job that spans tenants must set context per tenant transaction, not once per worker process.
- Do not run cross-tenant reports with an application role that bypasses RLS unless the report is explicitly authorized.
- Make tenant ID part of the job payload and validate it against the resource.
- Test jobs with at least two tenants and interleaved execution.

## Deliverables

- Chosen tenancy model and rationale.
- Tenant column and key conventions.
- RLS policy set and role model.
- Tenant-aware index and unique-constraint list.
- Cross-tenant leak review.
- Isolation test plan.

## Validation gates

- [ ] Tenant context comes from trusted server-side authorization.
- [ ] Every tenant-owned table has a non-null tenant key.
- [ ] Tenant keys are included in unique constraints and relationships where needed.
- [ ] Tenant-scoped indexes lead with the tenant key.
- [ ] RLS is enabled and forced where required.
- [ ] The application role cannot bypass RLS.
- [ ] Tenant context is transaction-local and safe for pooling.
- [ ] Updates cannot reassign a row to another tenant.
- [ ] Joins, reports, views, functions, and jobs are tenant-scoped.
- [ ] Isolation is tested with the real application role and at least two tenants.

## Anti-patterns

- Trusting `tenant_id` from the frontend.
- A tenant column on only some tables.
- Global unique constraints for tenant-local business identity.
- RLS enabled but the app connects as the table owner or a superuser.
- Session-level tenant context behind a transaction pooler.
- Forgetting `WITH CHECK` on updates.
- Assuming a filtered parent query protects every joined child.
- Cross-tenant background jobs with no per-tenant context.
- Schema-per-tenant without migration and backup automation.

## Cross-references

- `postgresql-database-security` for roles, privileges, and function security.
- `postgresql-constraints-integrity` for composite keys and tenant-safe constraints.
- `postgresql-testing-schema-validation` for RLS and isolation tests.
- `postgresql-scalability-partitioning` for tenant-aware pooling and large-tenant strategy.
- `postgresql-monitoring-capacity-planning` for per-tenant noisy-neighbor signals.

## References

- Row security policies: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- CREATE POLICY: https://www.postgresql.org/docs/current/sql-createpolicy.html
- ALTER TABLE: https://www.postgresql.org/docs/current/sql-altertable.html
- SET: https://www.postgresql.org/docs/current/sql-set.html
- System administration functions: https://www.postgresql.org/docs/current/functions-admin.html
