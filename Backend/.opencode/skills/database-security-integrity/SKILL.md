---
name: database-security-integrity
description: Secure PostgreSQL/SQL databases with least-privilege roles, parameterized queries, constraints, transactions, concurrency control, audit trails, and destructive-operation safeguards. Use when designing schemas, writing queries, configuring database permissions, or reviewing data integrity and deletion behavior.
---

# Database Security and Integrity

## Identity and purpose

Protect data at rest and preserve invariants under concurrency. The database is the last line of defense: constraints, roles, and transactions must hold even when application code is bypassed or buggy.

## Scope and responsibilities

- Role separation (app, migration, read-only, admin) and grants.
- Parameterized queries, transactions, isolation, locking, and idempotency.
- Constraints, foreign keys, uniqueness, check constraints, and indexes.
- Audit trails, soft delete, retention, and destructive-operation guards.
- Not owned here: migration rollout strategy (`database-migrations-backups`), tenant RLS policy (`saas-multitenancy-isolation`), or backups/PITR details (`database-migrations-backups`).

## When to activate

- Designing or changing a schema, index, constraint, or query.
- Configuring database users/roles or connection strings.
- Writing bulk updates/deletes, reports, or admin tooling.
- Investigating race conditions, deadlocks, orphaned rows, or data corruption.
- Reviewing soft delete, audit, retention, or GDPR erasure behavior.

## Engineering principles

1. **Least privilege.** The app cannot drop tables, alter schemas, or read other tenants by accident.
2. **Constraints are documentation that executes.** Enforce invariants in the schema, not only in services.
3. **Transactions define atomicity.** Keep them short and never hold them across network calls.
4. **Assume concurrency.** Read-modify-write without locking or versioning loses updates.
5. **Deletes are dangerous by default.** Every destructive statement needs a scope and a reviewable predicate.
6. **Audit sensitive changes.** Who changed what, when, from where, with before/after where lawful.
7. **Recovery is part of integrity.** A backup you have not restored is a hypothesis.

## Detailed implementation rules

### Roles and grants

Use separate roles:
- `app_rw`: DML on application tables/sequences; no DDL, no `TRUNCATE`, no `DROP`.
- `app_ro`: `SELECT` only, for analytics/reporting.
- `migrator`: DDL ownership, used only by the migration job.
- `admin`: break-glass, MFA, audited, not used by the app.

```sql
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO app_rw;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA app TO app_rw;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA app TO app_rw;
ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_rw;
```

- Never connect the app as the schema owner or superuser.
- Set `search_path` explicitly (for example `SET search_path = app, pg_catalog`) and quote identifiers where needed.
- Restrict `pg_read_all_data`/`pg_write_all_data` and direct catalog access.
- Use TLS for connections and rotate credentials.

### Queries

- Parameterize all values. Dynamic identifiers (table/column/sort) must be mapped through an allowlist, never bound as parameters or interpolated raw.
- Avoid `SELECT *` in production paths; select explicit columns to prevent accidental data exposure and reduce I/O.
- Add `LIMIT` and a stable order to list queries.
- Use `EXPLAIN (ANALYZE, BUFFERS)` for slow queries; verify index usage and row estimates.
- Avoid functions on indexed columns in predicates when they prevent index use; use expression indexes when justified.
- Batch large writes; do not hold a transaction open for thousands of round trips.

### Transactions and concurrency

- Keep transactions short; no HTTP calls, emails, or queue publishes inside them (use an outbox).
- Choose isolation deliberately; PostgreSQL defaults to `READ COMMITTED`. Use `REPEATABLE READ`/`SERIALIZABLE` only with retry handling for serialization failures.
- Use `SELECT ... FOR UPDATE` for read-modify-write on a single row, or optimistic concurrency with a `version` column and `UPDATE ... WHERE version = $n`.
- Acquire locks in a consistent order to reduce deadlocks; retry deadlocks with backoff.
- Use advisory locks for cross-row workflows only with a documented key strategy.
- Make consumers idempotent; transactions can commit while the client sees a timeout.

```sql
UPDATE funnels
SET name = $1, version = version + 1, updated_at = now()
WHERE id = $2 AND tenant_id = $3 AND version = $4
RETURNING version;
```

Zero rows means a conflict or missing resource; distinguish them explicitly.

### Constraints and indexes

- Primary keys on every table; foreign keys with deliberate `ON DELETE` behavior (`RESTRICT` by default; `CASCADE` only when ownership is true).
- `NOT NULL` for required fields; `CHECK` for enums/ranges; `UNIQUE` for natural keys, scoped by tenant where needed.
- Use partial unique indexes for soft-deleted rows:
  `CREATE UNIQUE INDEX ... ON funnels (tenant_id, slug) WHERE deleted_at IS NULL;`
- Index foreign keys used in joins/deletes, plus common filter/sort combinations. Avoid redundant indexes.
- Validate constraints on existing data before enforcing; use `NOT VALID` + `VALIDATE CONSTRAINT` for large tables.

### Audit trails

- Write append-only audit records for authentication, authorization changes, billing, exports, admin actions, and destructive operations.
- Include actor, tenant, action, resource, timestamp, request/correlation ID, IP/user agent (where lawful), and outcome. Avoid storing secrets or full sensitive payloads.
- Enforce append-only with grants/triggers; do not let the app role update/delete audit rows.
- Consider a separate schema/table with retention and integrity controls; hash-chaining is optional and only if the threat model requires tamper evidence.
- Application logs are not an audit trail. Load `logging-monitoring-audit`.

### Soft delete and retention

- Soft delete (`deleted_at`) is a product/recovery pattern, not a security boundary. Every query must filter it deliberately.
- Add partial unique indexes and foreign-key behavior that account for deleted rows.
- Hard-delete or anonymize for GDPR/erasure/retention requirements on a defined schedule.
- Do not let "delete" silently retain sensitive data forever without disclosure.
- Prevent mass deletion: require predicates, use `LIMIT` in maintenance scripts, run in a transaction with counts, and take a backup for high-risk operations.

### Destructive operations

- The app role must not have `TRUNCATE`, `DROP`, or schema-altering rights.
- Any ad-hoc `DELETE`/`UPDATE` without `WHERE` is forbidden. Require explicit scope, a pre-count, a transaction, and a post-count.
- Prefer soft delete or archival for user-facing deletion; perform hard deletes through a reviewed job.
- Enable `statement_timeout`, `lock_timeout`, and idle-in-transaction timeouts per role.
- Require explicit human approval for production `DROP`/`TRUNCATE`/mass deletion, with impact explained first.

## Security requirements

- **Apply least privilege.**
- **Separate application and migration database roles.**
- **Do not give normal application roles `DROP`, `TRUNCATE`, or schema modification privileges.**
- **Protect against mass `DELETE` and accidental data destruction.**
- **Use transactions where necessary.**
- **Implement audit trails for sensitive operations.**
- **Use soft delete when appropriate, without treating it as a complete security solution.**
- **Design reliable data recovery mechanisms.**
- Never log connection strings or query parameters containing PII.
- Row-level security is defense in depth, not a replacement for app-level authorization. Load `saas-multitenancy-isolation`.

## Correct implementation patterns

**Atomic transfer with row locks**

```sql
BEGIN;
SELECT balance FROM accounts WHERE id = $1 FOR UPDATE;
SELECT balance FROM accounts WHERE id = $2 FOR UPDATE;
UPDATE accounts SET balance = balance - $3 WHERE id = $1;
UPDATE accounts SET balance = balance + $3 WHERE id = $2;
COMMIT;
```

**Idempotent insert**

```sql
INSERT INTO payments (id, tenant_id, idempotency_key)
VALUES ($1, $2, $3)
ON CONFLICT (tenant_id, idempotency_key) DO NOTHING
RETURNING id;
```

## Anti-patterns and forbidden practices

- App user owns the schema or is superuser.
- `GRANT ALL` / `PUBLIC` privileges on application tables.
- String-concatenated SQL.
- `SELECT *` returned directly to clients.
- Long transactions containing HTTP/queue calls.
- Read-modify-write without locking/versioning.
- Missing foreign keys or relying only on application checks.
- Unbounded `UPDATE`/`DELETE`, or `TRUNCATE` in app code.
- Soft-deleted rows still returned by default queries.
- Audit logs mutable by the app role.
- Disabling constraints to "fix" bad data without cleaning it.

## Step-by-step workflow

### Phase 1 — Inspection
Map roles, grants, schema constraints, indexes, transaction usage, slow queries, deletion paths, and backup status. Check the connection user's privileges.

### Phase 2 — Threat analysis
Identify injection sinks, cross-tenant reads, race conditions, mass-delete paths, privilege escalation, audit gaps, and unrecoverable operations.

### Phase 3 — Design
Define constraints, indexes, isolation/locking, audit events, retention, and role grants. Choose soft vs hard delete explicitly.

### Phase 4 — Implementation
Parameterize queries, add constraints, wrap atomic changes in transactions, implement optimistic locking, and restrict grants.

### Phase 5 — Testing
Test constraints, concurrent updates, deadlock retries, tenant scoping, deletion guards, audit writes, and restore procedures. Load `backend-security-testing`.

### Phase 6 — Audit
Review privileges, query plans, missing indexes, unbounded statements, and audit integrity. Run `EXPLAIN` on critical paths.

### Phase 7 — Delivery
Document schema changes, lock/rollback behavior, retention, and operational runbooks. State verified recovery and residual risks.

## Validation checklist

- [ ] App role cannot perform DDL, `TRUNCATE`, or `DROP`.
- [ ] All queries are parameterized; identifiers are allowlisted.
- [ ] Constraints enforce critical invariants.
- [ ] Transactions are short and avoid external calls.
- [ ] Concurrent writes use locking or versioning.
- [ ] Sensitive operations produce append-only audit records.
- [ ] Destructive statements have explicit scope and approval.
- [ ] Soft-deleted data is filtered intentionally.
- [ ] Backups/restores are tested (see `database-migrations-backups`).

## Testing requirements

- Constraint and FK violation tests.
- Concurrent update/lost-update tests.
- Deadlock/serialization retry tests.
- Tenant-isolation tests with real SQL.
- Destructive-operation guard tests.
- Audit immutability tests.
- Query-plan regression tests for critical queries.

## Common mistakes

- Trusting the ORM to add tenant filters everywhere.
- Using `FOR UPDATE` without a consistent lock order.
- Catching a unique violation and continuing without resolving the conflict.
- Using `ON DELETE CASCADE` on unrelated aggregates.
- Treating soft delete as authorization or anonymization.
- Auditing only successful actions, not denials and destructive attempts.
- Leaving `idle_in_transaction_session_timeout` unset.
- Assuming a replica is consistent for read-after-write flows.

## Acceptance criteria

- The database enforces critical invariants independently of the app.
- Application credentials cannot destroy schema or mass-delete data.
- Concurrent operations are correct and tested.
- Sensitive changes are auditable and tamper-resistant.
- Recovery and retention behavior are documented and verified.

## References

- PostgreSQL docs: https://www.postgresql.org/docs/current/
- PostgreSQL GRANT: https://www.postgresql.org/docs/current/sql-grant.html
- PostgreSQL transaction isolation: https://www.postgresql.org/docs/current/transaction-iso.html
- OWASP SQL Injection Prevention: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- Cross-reference: `database-migrations-backups`, `saas-multitenancy-isolation`, `input-validation-injection-defense`, `logging-monitoring-audit`.
