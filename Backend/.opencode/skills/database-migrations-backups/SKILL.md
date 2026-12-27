---
name: database-migrations-backups
description: Plan safe versioned database migrations, zero-downtime schema evolution, backups, point-in-time recovery, rollback, and restore drills. Use when changing schemas, backfilling data, deploying migrations to production, or defining RPO/RTO and disaster recovery.
---

# Database Migrations and Backups

## Identity and purpose

Change schemas without breaking running code, losing data, or locking production. A migration is a deployment artifact with a rollback/roll-forward plan, not a one-off script.

## Scope and responsibilities

- Versioned migration workflow, review, ordering, and checksums.
- Expand/contract (parallel change), online DDL, backfills, and constraint validation.
- Backup strategy, PITR, retention, restore testing, and disaster recovery.
- Rollback vs roll-forward decisions and operational runbooks.
- Not owned here: role grants (`database-security-integrity`), tenant isolation (`saas-multitenancy-isolation`), or ORM query design (`nodejs-performance-optimization`).

## When to activate

- Adding/removing columns, tables, indexes, constraints, or types.
- Backfilling or transforming production data.
- Choosing a migration tool or configuring migration CI/CD.
- Defining backups, retention, RPO/RTO, or restore procedures.
- A deployment requires a schema change with rolling app instances.

## Engineering principles

1. **Migrations are code.** Versioned, reviewed, immutable once applied, and tested in CI.
2. **Backward compatible by default.** Old and new app versions must coexist during rollout.
3. **Expand, then contract.** Add new structures, dual-write/backfill, switch reads, then remove old structures in a later release.
4. **Never auto-run destructive production migrations.** Require explicit approval and a backup.
5. **Respect locks.** Know which DDL rewrites tables or takes strong locks.
6. **Prefer roll-forward.** Down migrations are emergency tools, not the normal path.
7. **A backup is unverified until restored.** Test restores on a schedule.

## Detailed implementation rules

### Migration workflow

- Use one migration per logical change, ordered by timestamp/sequence, with a checksum recorded in a migrations table.
- Never edit an applied migration; add a corrective migration.
- Run migrations as a dedicated role/job, not from every app instance at startup.
- Make migrations idempotent where the tool allows, and guard data changes with existence checks.
- Test migrations against a production-like snapshot/size, not only an empty schema.
- Keep migrations deterministic: no random data, no external API calls, no dependency on current wall-clock beyond explicit timestamps.
- Separate schema changes from large data backfills; run backfills in bounded batches.

### Backward-compatible patterns

**Add a column**

1. Add nullable column (or with a safe default, noting rewrite behavior).
2. Deploy code that writes both old/new if needed.
3. Backfill in batches.
4. Add `NOT NULL`/constraint after validation.
5. Remove old column in a later contract release.

```sql
ALTER TABLE funnels ADD COLUMN published_at timestamptz;
-- backfill in batches
UPDATE funnels SET published_at = updated_at WHERE published_at IS NULL AND id BETWEEN $1 AND $2;
ALTER TABLE funnels ALTER COLUMN published_at SET NOT NULL;
```

**Rename/replace**

- Do not rename directly while old code runs. Add the new name, dual-write, migrate reads, then drop the old name.
- For enum-like values, add new values first; remove old values only after no writer uses them.

**Large tables**

- `CREATE INDEX CONCURRENTLY` avoids blocking writes but cannot run inside a transaction; configure the tool accordingly.
- Add constraints as `NOT VALID`, then `VALIDATE CONSTRAINT` (takes a weaker lock).
- Avoid `ALTER COLUMN TYPE` rewrites during peak traffic; use a new column + backfill + swap.
- Set `lock_timeout` on migrations so they fail fast instead of queuing behind/blocking traffic.
- Drop indexes concurrently where supported.

### Backfills

- Batch by primary key or a stable key; sleep/yield between batches; make each batch idempotent.
- Throttle based on replication lag, CPU, and lock waits.
- Record progress and resume safely after failure.
- Never run an unbounded `UPDATE` in a single transaction.
- Validate counts/checksums before and after.

### Rollback and roll-forward

- Prefer a forward fix when the new schema is additive.
- A down migration must be tested and must not lose data created after the up migration.
- Destructive down migrations (dropping columns/tables) require approval and a backup.
- Keep application rollback compatible with the expanded schema for at least one release.

### Backups and recovery

- Use automated backups plus continuous WAL archiving/PITR for PostgreSQL where available.
- Encrypt backups at rest and in transit; restrict access; separate backup credentials.
- Define RPO (acceptable data loss) and RTO (acceptable downtime) with the business.
- Store backups in a different failure domain/account; protect against ransomware (immutable/object lock where possible).
- Test restore regularly into an isolated environment and record the time and verification queries.
- Document what is not covered (for example external object storage, Redis, search indexes).

## Security requirements

- **Never automatically execute destructive production migrations.**
- **Back up before critical schema changes.**
- **Review migrations before execution.**
- **Test restoration procedures.**
- **Use progressive and backward-compatible migrations when possible.**
- **Establish explicit recovery objectives.**
- Migration credentials must not be available to the app runtime.
- Do not put production data or credentials in migration scripts, fixtures, or CI logs.
- Restrict who can run migrations and audit every production execution.
- Require explicit approval before `DROP`, `TRUNCATE`, column removal, or irreversible type changes.

## Correct implementation patterns

**Expand/contract deployment**

```text
Release 1: add nullable column + dual-write
Release 2: backfill + validate + switch reads
Release 3: stop writing old column
Release 4: drop old column (after backup/approval)
```

**Safe constraint**

```sql
ALTER TABLE funnels ADD CONSTRAINT funnels_slug_not_null CHECK (slug IS NOT NULL) NOT VALID;
ALTER TABLE funnels VALIDATE CONSTRAINT funnels_slug_not_null;
```

## Anti-patterns and forbidden practices

- Auto-running `migrate deploy`/`db push` at app startup in production.
- Editing an already-applied migration.
- `DROP TABLE`/`TRUNCATE`/column drop in an automated pipeline without approval.
- A single unbounded `UPDATE` backfill during peak traffic.
- Adding a `NOT NULL` column with a volatile default that rewrites a huge table without planning.
- `CREATE INDEX` (non-concurrent) on a hot large table.
- Down migrations that delete data or were never tested.
- Treating a successful backup job as proof of recoverability.
- Storing backups with the same credentials/account as production.
- Long-running migrations without `lock_timeout`/`statement_timeout`.

## Step-by-step workflow

### Phase 1 — Inspection
Read the migration tool, migration history, schema, table sizes, index list, traffic patterns, replication setup, backup policy, and deployment topology. Identify long-running transactions and locks.

### Phase 2 — Threat analysis
Assess data loss, lock contention, rollback safety, old/new code coexistence, backup gaps, and permission scope. For destructive changes, quantify affected rows and dependencies.

### Phase 3 — Design
Choose expand/contract stages, batching, online DDL, validation strategy, deployment order, and rollback/roll-forward. Define RPO/RTO and approval gates.

### Phase 4 — Implementation
Write the migration, backfill job, guards, timeouts, and verification queries. Update the app for dual-read/write. Never combine unrelated schema changes.

### Phase 5 — Testing
Run on a production-like snapshot; measure locks/duration; test old and new app versions; verify backfill resume; test restore into an isolated environment; test the down path only if it will be used.

### Phase 6 — Audit
Review for destructive statements, table rewrites, missing timeouts, unbounded updates, and credential exposure. Verify backups exist immediately before execution and restoration was tested.

### Phase 7 — Delivery
Document stages, deployment order, monitoring, abort criteria, rollback/roll-forward, and verification results. State actual duration/lock impact and residual risk.

## Validation checklist

- [ ] Migration is versioned, reviewed, and immutable after apply.
- [ ] Old and new app versions can coexist during rollout.
- [ ] Large tables avoid blocking DDL; `lock_timeout` is set.
- [ ] Backfills are batched, resumable, and idempotent.
- [ ] Constraints are validated safely after data cleanup.
- [ ] Destructive changes require explicit approval and a backup.
- [ ] A restore has been tested; RPO/RTO are documented.
- [ ] Migration credentials are separate from app credentials.
- [ ] Rollback/roll-forward is documented and compatible.

## Testing requirements

- Migration up/down (or forward-fix) tests on a real database.
- Production-size performance test for DDL/backfill.
- Old/new app compatibility tests during rollout.
- Constraint validation and data-integrity checks.
- Restore drill with timing and row-count verification.
- CI check that no applied migration was modified and no destructive statement is unreviewed.

## Common mistakes

- Assuming adding a nullable column is always instant; defaults and rewrites vary by version.
- Running `CREATE INDEX CONCURRENTLY` inside a transaction and failing mid-deploy.
- Backfilling without throttling, causing replication lag or lock escalation.
- Dropping the old column before all instances stop reading it.
- Testing only on an empty database.
- Keeping backups only in the same region/account.
- Never restoring, so corruption is discovered during an incident.
- Letting app startup race multiple migration runners.

## Acceptance criteria

- Deployments tolerate mixed app versions and complete without downtime.
- No migration can silently destroy data.
- Backfills are bounded and recoverable.
- Backups and PITR meet documented RPO/RTO and have been restored successfully.
- Every production migration is reviewed, approved, and observable.

## References

- PostgreSQL ALTER TABLE: https://www.postgresql.org/docs/current/sql-altertable.html
- PostgreSQL CREATE INDEX: https://www.postgresql.org/docs/current/sql-createindex.html
- PostgreSQL backup and restore: https://www.postgresql.org/docs/current/backup.html
- PostgreSQL PITR: https://www.postgresql.org/docs/current/continuous-archiving.html
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- Cross-reference: `database-security-integrity`, `saas-multitenancy-isolation`, `backend-security-testing`.
