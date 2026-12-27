# PostgreSQL Database Design Checklist

Practical pre-production review for a complete PostgreSQL design. Use it with the 16 skills under `.opencode/skills/`; it is a reference, not a replacement for their detailed protocols.

Mark each item **PASS**, **FAIL**, **N/A**, or **RISK ACCEPTED** with an owner and evidence. Do not sign off with unresolved FAIL items on critical invariants.

## 0. Scope and evidence

- [ ] Business capability and owning domain are named.
- [ ] Expected row counts, growth rate, read/write mix, and latency targets are documented.
- [ ] Target PostgreSQL major version is recorded (`SHOW server_version_num`).
- [ ] Required extensions and hosting-provider restrictions are known.
- [ ] Existing production data volume and migration history were used for the review.
- [ ] The schema and migration were tested on a production-like copy, not only an empty database.
- [ ] Decisions that are expensive to reverse have an ADR.

## 1. Tables, columns, and ownership

- [ ] Every table represents a coherent entity, relationship, or explicitly justified read model.
- [ ] Every table has one owning module/domain.
- [ ] No domain writes another domain's tables directly.
- [ ] Table names, column names, and constraint names follow one documented convention.
- [ ] Identifiers fit PostgreSQL's 63-byte limit and avoid reserved words.
- [ ] No table stores multiple unrelated meanings or one row per UI screen.
- [ ] Large blobs/documents are separated from hot transactional rows where appropriate.
- [ ] History, audit, and current-state data are separated when their lifecycles differ.
- [ ] Soft-delete columns and their queries are documented.
- [ ] Table comments exist for non-obvious tables and columns.

## 2. Types and nullability

- [ ] Every column has a business-justified type.
- [ ] Money uses exact `numeric` with defined precision/scale and a currency, or documented integer minor units.
- [ ] No floating-point type is used for exact financial values.
- [ ] Instants use `timestamptz`; calendar dates use `date`; durations use `interval` or documented units.
- [ ] Timestamps have documented semantics (event, ingest, business date, expiry).
- [ ] UUID vs integer keys are chosen from scale, distribution, security, and index-locality trade-offs.
- [ ] New integer keys use identity columns, not `serial`.
- [ ] `varchar(n)` lengths are real business rules, not habits.
- [ ] `char(n)` is used only for truly fixed-width codes.
- [ ] Booleans are `boolean`, not characters or integers.
- [ ] JSONB is used only for genuinely variable data; stable attributes are columns.
- [ ] Arrays are not hiding child entities with identity or lifecycle.
- [ ] Enum types have an evolution plan, or a lookup/check alternative is used.
- [ ] Nullable columns have one documented meaning of NULL.
- [ ] Defaults are valid business values, not hidden state.
- [ ] No type is newer than the target PostgreSQL version.

## 3. Relationships and keys

- [ ] Every table has a primary key.
- [ ] Primary keys are stable and not mutable business attributes.
- [ ] Every foreign key has a deliberate `ON DELETE` and `ON UPDATE` action.
- [ ] `CASCADE` is limited to children with no independent lifecycle.
- [ ] Critical parents use `RESTRICT`/`NO ACTION`, not accidental cascades.
- [ ] No orphan-producing path is undefined.
- [ ] Many-to-many relationships use junction tables with uniqueness on the pair.
- [ ] Junction-table attributes belong to the relationship, not to either side.
- [ ] One-to-one relationships enforce uniqueness on the optional side.
- [ ] Polymorphic references have a documented integrity strategy.
- [ ] Tenant-scoped relationships cannot cross tenant boundaries.
- [ ] An ERD exists for complex domains and matches the DDL.

## 4. Constraints and invariants

- [ ] Every critical business invariant is enforced by a constraint or has a documented reason it cannot be.
- [ ] `NOT NULL` is used unless the value is genuinely optional/unknown.
- [ ] Unique constraints include tenant/workspace scope where required.
- [ ] Case-insensitive identity has a `lower(...)` index or `citext` strategy.
- [ ] Partial unique indexes enforce uniqueness among active rows where soft delete is used.
- [ ] `CHECK` constraints are row-local, deterministic, and named.
- [ ] Cross-row rules use a transaction, trigger, or application protocol, not a misleading `CHECK`.
- [ ] Exclusion constraints are used for non-overlap rules where appropriate.
- [ ] Composite foreign keys protect tenant-scoped references.
- [ ] Constraint violations have clear names and are tested.
- [ ] Existing data was validated before adding constraints.
- [ ] Large-table constraints use `NOT VALID` + `VALIDATE` where appropriate.

## 5. Normalization and duplication

- [ ] Each business fact has one authoritative location.
- [ ] 1NF: no repeating groups or comma-separated foreign keys.
- [ ] 2NF: no non-key attribute depends on only part of a composite key.
- [ ] 3NF/BCNF anomalies have been checked.
- [ ] Update, insert, and delete anomalies were tested.
- [ ] Every denormalization has a documented reason, source of truth, and synchronization owner.
- [ ] Denormalized data has a bounded staleness policy and a reconciliation/drift test.
- [ ] Materialized views have a refresh policy and lock/freshness analysis.
- [ ] Summary tables have a rebuild procedure.
- [ ] No two writable copies of the same fact exist.

## 6. Indexes

- [ ] Every index maps to a named query, constraint, or critical access path.
- [ ] Index type matches the operators (B-tree, hash, GIN, GiST, BRIN, SP-GiST).
- [ ] Composite index column order matches equality, range, and sort patterns.
- [ ] Foreign-key referencing columns have an indexing decision.
- [ ] Partial indexes match query predicates.
- [ ] Expression indexes match query expressions and casts.
- [ ] Covering indexes were validated with `EXPLAIN (ANALYZE, BUFFERS)` and index-only scans.
- [ ] Redundant, duplicate, and prefix-redundant indexes are removed or justified.
- [ ] Index write/storage/vacuum cost is acceptable.
- [ ] Large index builds use concurrent builds where appropriate.
- [ ] Invalid indexes and unused-index decisions have an owner.
- [ ] Index names follow the convention and are diagnosable.

Useful checks:

```sql
-- Foreign keys without a leading-column index on the referencing side
SELECT c.conrelid::regclass AS table_name, c.conname,
       pg_get_constraintdef(c.oid) AS definition
FROM pg_constraint c
WHERE c.contype = 'f';

-- Index inventory
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY 1, 2, 3;
```

Review the foreign-key query manually or with a catalog query that matches the referenced column order; PostgreSQL does not auto-index the referencing side.

## 7. Multi-tenancy and RLS

- [ ] Tenancy model is chosen (shared schema, schema-per-tenant, database-per-tenant) with rationale.
- [ ] Tenant context comes from authenticated server-side authorization, never a client-supplied ID alone.
- [ ] Every tenant-owned table has a non-null tenant key.
- [ ] Tenant keys are part of unique constraints and relationships where needed.
- [ ] Tenant-scoped indexes lead with the tenant key.
- [ ] RLS is enabled and forced where required.
- [ ] The application role cannot bypass RLS (`BYPASSRLS`, superuser, or owner).
- [ ] Tenant context is transaction-local for pooled connections.
- [ ] `WITH CHECK` prevents tenant reassignment on updates.
- [ ] Joins, aggregates, views, functions, reports, exports, and jobs are tenant-scoped.
- [ ] At least two tenants were tested with overlapping business keys.
- [ ] Cross-tenant access attempts were tested with the real application role.

## 8. Security and privileges

- [ ] Application, migration, reporting, backup, and admin roles are separate.
- [ ] The application does not use a superuser or `BYPASSRLS` role.
- [ ] Privileges are minimal; no `GRANT ALL` to runtime roles.
- [ ] `PUBLIC` cannot create objects in application schemas.
- [ ] Default privileges are set for future objects.
- [ ] Schema and sequence `USAGE` grants are explicit.
- [ ] `TRUNCATE` and DDL are not granted to runtime roles.
- [ ] Remote connections use TLS and restricted `pg_hba.conf` rules.
- [ ] `scram-sha-256` is preferred; legacy auth is justified.
- [ ] Every `SECURITY DEFINER` function has a safe `search_path`.
- [ ] Privileged function `EXECUTE` is revoked from `PUBLIC`.
- [ ] SQL values are parameterized; identifiers are allowlisted.
- [ ] Audit logging exists for required events and excludes secrets.
- [ ] Backups and secrets are encrypted and access-controlled.
- [ ] Denials and RLS were tested as the actual application role.

## 9. Transactions and concurrency

- [ ] Transaction boundaries contain only related writes.
- [ ] No external calls, emails, or user waits occur inside a transaction.
- [ ] Isolation level matches the consistency requirement.
- [ ] Read-modify-write paths use atomic SQL, optimistic versioning, or pessimistic locks.
- [ ] Counters, balances, quotas, and inventory cannot be lost or oversold under concurrency.
- [ ] Deadlocks/serialization failures have a bounded retry policy.
- [ ] Locks are minimal and acquired in a consistent order.
- [ ] Idempotency keys or `ON CONFLICT` protect retryable writes.
- [ ] Queue claims use `SKIP LOCKED` correctly and can reclaim crashed workers.
- [ ] Long transactions and `idle in transaction` are monitored.
- [ ] Concurrency was tested with at least two independent sessions.

## 10. Performance and capacity

- [ ] Critical queries were checked with `EXPLAIN (ANALYZE, BUFFERS)` on realistic data.
- [ ] No unbounded list query or `SELECT *` on wide rows.
- [ ] Pagination is keyset or otherwise bounded; `OFFSET` risk is documented.
- [ ] N+1 query patterns are eliminated or measured.
- [ ] Join columns have compatible types and indexes.
- [ ] Statistics are fresh; misestimates were investigated.
- [ ] Table/index/WAL/backup growth and peak headroom are estimated.
- [ ] Connection count and pooling mode are sized for the workload.
- [ ] Partitioning is deferred unless evidence requires it.
- [ ] Read replicas have a lag-tolerance and routing policy.
- [ ] Capacity includes indexes, WAL, replicas, backups, and maintenance overhead.

## 11. Migrations and deployment

- [ ] Migrations are versioned, ordered, and checksummed; applied migrations are never edited.
- [ ] The migration was tested from the previous production schema with data.
- [ ] Expand-contract or backward compatibility covers the rolling-deploy window.
- [ ] Lock levels and durations are known.
- [ ] `lock_timeout` and `statement_timeout` guardrails are set.
- [ ] `CREATE INDEX CONCURRENTLY` runs outside a transaction and handles invalid indexes.
- [ ] Constraints use `NOT VALID` + `VALIDATE` on large tables.
- [ ] Backfills are batched, resumable, idempotent, and throttled.
- [ ] Destructive changes have a backup/PITR and recovery plan.
- [ ] Rollback or forward-fix is documented; no false promise of automatic rollback.
- [ ] Temporary compatibility structures have a removal date.
- [ ] Post-migration verification queries pass.

## 12. Backup and recovery

- [ ] RPO and RTO are documented and agreed.
- [ ] Backups are automated and monitored.
- [ ] At least one copy is outside the primary failure domain.
- [ ] Backups are encrypted and access-controlled.
- [ ] WAL archiving (if used) is monitored for gaps/failures.
- [ ] A restore was tested on a separate instance.
- [ ] PITR was tested to a specific target.
- [ ] Roles, extensions, ownership, and privileges restore correctly.
- [ ] Actual restore time meets RTO.
- [ ] Retention, legal hold, and deletion protection are documented.
- [ ] A replica is not treated as a backup.

## 13. Monitoring and operations

- [ ] `pg_stat_statements` and core statistics are enabled.
- [ ] Slow queries are ranked by total and mean impact.
- [ ] Connections, active/idle, `idle in transaction`, and pool waits are monitored.
- [ ] Locks, blocking chains, and deadlocks are visible.
- [ ] Autovacuum health, dead tuples, and transaction ID wraparound are monitored.
- [ ] Table/index/WAL/backup storage growth is tracked.
- [ ] Checkpoints and WAL generation are monitored.
- [ ] Replication lag and archive failures are monitored.
- [ ] Alerts tie to SLOs, have runbooks, and avoid flapping.
- [ ] A restore/failover drill has been performed.

Useful checks:

```sql
SELECT pid, state, wait_event_type, wait_event,
       now() - xact_start AS xact_age,
       left(query, 160) AS query
FROM pg_stat_activity
WHERE pid <> pg_backend_pid()
ORDER BY xact_start NULLS LAST;

SELECT relname, n_live_tup, n_dead_tup, last_autovacuum, last_autoanalyze
FROM pg_stat_user_tables
ORDER BY n_dead_tup DESC
LIMIT 20;
```

## 14. Testing and validation

- [ ] Critical invariants have negative tests that assert the named constraint or SQLSTATE.
- [ ] Deletion, update, and soft-delete behavior is tested.
- [ ] Transaction commit/rollback is tested.
- [ ] Concurrency is tested with independent connections.
- [ ] RLS and tenant isolation are tested as the real application role.
- [ ] Migrations are tested from a previous schema with realistic data.
- [ ] Fixtures are deterministic, isolated, and free of production personal data.
- [ ] CI uses the production PostgreSQL major version and required extensions.
- [ ] Performance smoke tests use representative volume or a documented substitute.
- [ ] Mock-only tests are not presented as database validation.

## 15. Sign-off

| Area | Result | Evidence | Owner | Residual risk |
| --- | --- | --- | --- | --- |
| Architecture/model |  |  |  |  |
| Types/normalization |  |  |  |  |
| Keys/constraints |  |  |  |  |
| Indexes/performance |  |  |  |  |
| Tenancy/RLS |  |  |  |  |
| Security/privileges |  |  |  |  |
| Transactions/concurrency |  |  |  |  |
| Migrations/rollback |  |  |  |  |
| Backup/recovery |  |  |  |  |
| Monitoring/capacity |  |  |  |  |
| Testing |  |  |  |  |

### Blockers

Do not go to production with any of these unresolved:

- A critical invariant enforced only by the frontend.
- A tenant-owned table without tenant scope.
- An application role that is superuser or `BYPASSRLS` when RLS is required.
- A destructive migration without a verified backup/PITR path.
- A production restore that has never been tested.
- Autovacuum disabled without a documented, tested reason.
- Unbounded user-facing queries or unindexed critical foreign keys.
- Money stored in floating point.
- A failed or invalid concurrent index left in place.

### Conditional items

These may be N/A with a documented reason:

- Partitioning, read replicas, or sharding.
- Schema-per-tenant or database-per-tenant.
- JSONB usage.
- Exclusion constraints.
- `pg_stat_statements` or `pgstattuple` when the provider does not allow them; provide an alternative.
- PITR when RPO genuinely permits coarser recovery.
