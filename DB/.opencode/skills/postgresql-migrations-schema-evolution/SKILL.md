---
name: postgresql-migrations-schema-evolution
description: Use when planning or reviewing PostgreSQL schema changes, versioned migrations, expand-contract rollouts, lock-safe DDL, concurrent index builds, data backfills, or rollback and recovery plans. Pairs with postgresql-backup-disaster-recovery and postgresql-testing-schema-validation.
---

# PostgreSQL Migrations and Schema Evolution

## Mission

Change production schemas without breaking running applications, blocking traffic, or losing data. Treat every migration as a deployment with a lock plan, compatibility window, validation, and recovery path.

## Use this skill when

- Adding, removing, renaming, or retyping a column.
- Adding constraints, indexes, foreign keys, or partitions.
- Backfilling or transforming data.
- Planning a zero-downtime or rolling deployment.
- Reviewing a migration for lock risk or rollback safety.
- Recovering from a failed or partially applied migration.

Always pair with `postgresql-backup-disaster-recovery` for destructive changes and `postgresql-testing-schema-validation` for migration tests.

## Required inputs

- Current and target schema, including deployed application versions.
- Table sizes, write rates, and traffic patterns.
- Acceptable lock duration and deployment window.
- Migration tool and whether it wraps statements in a transaction.
- Backup/PITR status and rollback constraints.
- Target PostgreSQL version from `SHOW server_version_num`.

## Workflow

1. **Classify the change.** Additive, destructive, type-changing, constraint, index, data backfill, or partition operation.
2. **Design for compatibility.** Prefer expand-contract: add new structures, dual-write/dual-read, backfill, switch, then remove old structures.
3. **Check lock levels.** Identify the strongest lock each statement takes and how long it is held.
4. **Test on realistic data.** Use a production-like copy, not an empty schema. Measure duration and locks.
5. **Plan the deployment order.** Migrate before deploy, after deploy, or in a separate job; ensure old and new code can coexist.
6. **Backfill safely.** Batch by a stable key, commit frequently, throttle, make resumable and idempotent.
7. **Validate.** Use `NOT VALID` + `VALIDATE CONSTRAINT`, concurrent index builds, and post-migration checks.
8. **Prepare rollback/recovery.** Know which changes are reversible and which require restore or a forward fix.
9. **Execute with guardrails.** Set `lock_timeout` and `statement_timeout`; abort rather than queue behind a lock.
10. **Observe and clean up.** Verify plans, constraints, and data; remove temporary structures after the compatibility window.

## Change playbook

| Change | Safe pattern | Main risk |
| --- | --- | --- |
| Add nullable column | `ALTER TABLE ... ADD COLUMN ... NULL` | Defaults and backfills |
| Add column with default | Non-volatile default is fast in modern versions; verify target | Volatile default rewrites the table |
| Add `NOT NULL` | Backfill, add validated `CHECK`, then `SET NOT NULL` | Full scan and lock |
| Drop column | Stop reads/writes first; drop after compatibility window | Old code selecting the column |
| Rename column/table | Add new + dual-write/read; avoid in-place rename during rolling deploy | Old code breaks immediately |
| Change type | New column + backfill + dual-write + swap; or `USING` with a lock plan | Rewrite and incompatible casts |
| Add index | `CREATE INDEX CONCURRENTLY` where appropriate | Cannot run in a transaction; invalid index on failure |
| Add unique constraint | `CREATE UNIQUE INDEX CONCURRENTLY` then attach as constraint | Duplicate data and lock behavior |
| Add foreign key/check | `NOT VALID`, then `VALIDATE CONSTRAINT` | Existing violations and validation scan |
| Add partition | Create partition, attach with lock awareness | Constraint checks and lock contention |
| Backfill data | Batched updates by key, resumable | Long transactions, bloat, lock contention |

## Lock-safe DDL rules

- Set a short `lock_timeout` for migration sessions, for example `SET lock_timeout = '3s'`. If the lock cannot be acquired, retry later rather than blocking the application.
- Set `statement_timeout` for migration statements when appropriate; do not let a migration run unbounded.
- `ALTER TABLE` often takes an `ACCESS EXCLUSIVE` lock even when the data change is small. The lock wait, not only the execution time, matters.
- Adding a column with a constant default is fast in modern PostgreSQL for non-volatile defaults; a volatile default can rewrite the table. Verify the target version and test.
- `CREATE INDEX CONCURRENTLY` cannot run inside a transaction block. It can leave an `INVALID` index if it fails; drop and rebuild it.
- `CREATE INDEX CONCURRENTLY` on partitioned tables has version-specific restrictions. Verify before relying on it.
- `VALIDATE CONSTRAINT` takes a `SHARE UPDATE EXCLUSIVE` lock on the table in common cases; it still needs a plan and a timeout.
- `ALTER TYPE ... USING` can rewrite the table and hold an exclusive lock. Prefer a new column and online backfill for large tables.
- `VACUUM FULL`, `CLUSTER`, and some `ALTER TABLE` rewrites block reads/writes; schedule or avoid them in hot paths.
- `DETACH PARTITION CONCURRENTLY` is version-dependent; verify and plan for lock behavior.

## Expand-contract example

Goal: rename `name` to `display_name` without breaking old code.

1. Add `display_name` nullable.
2. Deploy code that writes both `name` and `display_name`, and reads `display_name` with a fallback to `name`.
3. Backfill `display_name` in batches.
4. Add `NOT NULL` after validation if required.
5. Switch reads to `display_name` and stop writing `name`.
6. Drop `name` after the old version is fully retired.

Do not rename in place during a rolling deploy unless every running version already uses the new name.

## Backfill rules

- Batch by a stable, indexed key (`id`, `(created_at, id)`), not by `LIMIT` with no order.
- Commit each batch; do not run a single transaction over millions of rows.
- Make the backfill idempotent and resumable; record progress or derive it from the data.
- Throttle to protect latency and replication; monitor lag and locks.
- Avoid updating rows that do not need changes.
- Test the backfill on a production-like copy and measure bloat/vacuum impact.
- Keep the application compatible with both filled and unfilled rows during the window.

## Migration tooling rules

- Use versioned, ordered migrations with checksums; never edit an applied migration.
- Know whether the tool runs each migration in a transaction. Statements such as `CREATE INDEX CONCURRENTLY` need to run outside one.
- Keep migrations deterministic and environment-independent; no ad-hoc data from a developer machine.
- Separate schema migrations from large data backfills when the tool or lock budget requires it.
- Include verification queries and a rollback/forward-fix note in the migration description.
- Test from the previous production schema, not only from an empty database.

## Rollback and recovery

- Not every migration has a safe automatic rollback. A dropped column or destructive rewrite may require restore or a forward fix.
- Prefer additive changes and backward-compatible code to make rollback practical.
- Take a backup or verify PITR before destructive changes. See `postgresql-backup-disaster-recovery`.
- If a migration fails midway, inspect the actual state; do not blindly rerun a non-idempotent script.
- For invalid concurrent indexes, drop and rebuild; do not leave them in place.
- Document the recovery time and data-loss window for destructive changes.

## Deliverables

- Change classification and compatibility plan.
- Exact DDL with lock levels and timeouts.
- Backfill plan with batching and resume strategy.
- Deployment order across application versions.
- Validation queries and post-migration checks.
- Rollback/forward-fix and recovery plan.

## Validation gates

- [ ] The change was tested on a production-like schema and data volume.
- [ ] Lock levels and durations are known and acceptable.
- [ ] `lock_timeout`/`statement_timeout` guardrails are set.
- [ ] Old and new application versions can coexist during the window.
- [ ] Destructive changes have a backup/PITR and recovery plan.
- [ ] Concurrent index builds run outside a transaction and handle invalid indexes.
- [ ] Constraints use `NOT VALID` + `VALIDATE` where appropriate.
- [ ] Backfills are batched, resumable, and idempotent.
- [ ] Post-migration verification queries pass.
- [ ] Temporary compatibility structures have a removal date.

## Anti-patterns

- Running an untested migration directly on production.
- Renaming or dropping columns while old code is still deployed.
- Long `ALTER TABLE` rewrites during peak traffic.
- `CREATE INDEX CONCURRENTLY` inside a transaction.
- Leaving invalid indexes after a failed build.
- One giant backfill transaction.
- Assuming every migration has an automatic rollback.
- Editing an already-applied migration.
- Adding a constraint without checking existing data.

## Cross-references

- `postgresql-constraints-integrity` for constraint syntax and validation.
- `postgresql-transactions-concurrency` for lock and transaction behavior.
- `postgresql-backup-disaster-recovery` for restore and PITR.
- `postgresql-testing-schema-validation` for migration tests.
- `postgresql-scalability-partitioning` for partition DDL and retention.
- `postgresql-monitoring-capacity-planning` for lock and lag monitoring.

## References

- ALTER TABLE: https://www.postgresql.org/docs/current/sql-altertable.html
- CREATE INDEX: https://www.postgresql.org/docs/current/sql-createindex.html
- Explicit locking: https://www.postgresql.org/docs/current/explicit-locking.html
- Routine vacuuming: https://www.postgresql.org/docs/current/routine-vacuuming.html
- Backup and restore: https://www.postgresql.org/docs/current/backup.html
