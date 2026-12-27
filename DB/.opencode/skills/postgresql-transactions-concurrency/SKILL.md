---
name: postgresql-transactions-concurrency
description: Use when designing PostgreSQL transaction boundaries, isolation levels, row locks, deadlock handling, optimistic or pessimistic concurrency, advisory locks, counters, queues, or idempotent writes. Pairs with postgresql-constraints-integrity and postgresql-testing-schema-validation.
---

# PostgreSQL Transactions and Concurrency

## Mission

Protect business invariants under concurrent access. Application-level checks are not enough; transactions, locks, atomic SQL, isolation levels, and retries must be designed together.

## Use this skill when

- A write path reads a value, decides, and writes it back.
- Inventory, balances, quotas, counters, or limited slots can be oversold.
- Two transactions can update the same row or set of rows.
- Designing a queue, job claim, or idempotent API.
- Choosing an isolation level or handling serialization failures.
- Investigating deadlocks, lock waits, or "idle in transaction" sessions.

Do not use this skill to enforce static row-local rules; use `postgresql-constraints-integrity`.

## Required inputs

- The business invariant and the exact rows it spans.
- Expected concurrency and transaction duration.
- Read/write mix and acceptable retry behavior.
- Whether the operation is idempotent and how retries are identified.
- Target PostgreSQL version from `SHOW server_version_num`.

## Isolation levels

| Level | Prevents | Still possible | Default use |
| --- | --- | --- | --- |
| `READ COMMITTED` | Dirty reads | Non-repeatable reads, phantoms, lost updates if read-modify-write | PostgreSQL default; short transactions |
| `REPEATABLE READ` | Non-repeatable reads, phantoms (snapshot) | Serialization failures on concurrent updates | Multi-statement consistent reads |
| `SERIALIZABLE` | Serialization anomalies | Serialization failures requiring retry | Critical invariants spanning rows/tables |

- PostgreSQL's `REPEATABLE READ` uses a snapshot and can raise serialization failures when a concurrent update conflicts.
- `SERIALIZABLE` uses Serializable Snapshot Isolation (SSI); it does not block all conflicts, it aborts some transactions.
- Always implement retry for SQLSTATE `40001` (serialization failure) and `40P01` (deadlock detected) when using these levels.
- Do not raise the isolation level to hide a bad read-modify-write pattern; use atomic SQL or explicit locks.

## MVCC and transaction scope

- ACID means the transaction is atomic, consistent, isolated, and durable; do not trade away one property without an explicit business decision.
- MVCC keeps multiple row versions visible to different snapshots. Long transactions retain old versions, delay vacuum, and increase bloat.
- Avoid table-level locks (`LOCK TABLE`, broad `ALTER TABLE`) in hot paths; prefer row-level locks, atomic SQL, or advisory locks.
- A transaction is not a workflow engine. Keep it short and free of external calls.

## Workflow

1. **Define the unit of work.** State everything that must commit or roll back together.
2. **Identify the invariant.** Which rows, ranges, or aggregates must remain consistent?
3. **Choose the concurrency strategy.** Atomic SQL, optimistic versioning, pessimistic row lock, advisory lock, or serializable transaction.
4. **Keep the transaction short.** Do not call external services, send email, or wait on user input inside a transaction.
5. **Lock the minimum.** Lock only the rows needed, in a consistent order.
6. **Handle conflicts.** Retry serialization/deadlock failures with bounded backoff; return a clear conflict response when appropriate.
7. **Make writes idempotent.** Use a unique idempotency key or `ON CONFLICT` for retryable operations.
8. **Test concurrently.** Use two or more sessions to prove the invariant under interleaving.
9. **Observe.** Monitor lock waits, deadlocks, and long transactions.

## Row-level locking

| Clause | Effect | Use |
| --- | --- | --- |
| `FOR UPDATE` | Locks rows for update; blocks other updates and key changes | Strong exclusive lock when you will update the row |
| `FOR NO KEY UPDATE` | Locks rows without blocking foreign-key checks | Most updates that do not change key columns |
| `FOR SHARE` | Shared lock; blocks updates but allows other shares | Read a row that must not change |
| `FOR KEY SHARE` | Weakest; blocks key changes only | Foreign-key-style protection |

- `NOWAIT` fails immediately instead of waiting; `SKIP LOCKED` is useful for queue workers but must be understood: skipped rows may be processed by another worker.
- Lock rows in a deterministic order (for example by primary key ascending) to reduce deadlocks.
- Do not hold locks while calling external APIs; enqueue work and commit.
- `SELECT ... FOR UPDATE` on a large set can lock many rows and cause contention.

## Atomic SQL and counters

Prefer a single statement when the invariant is expressible:

```sql
UPDATE inventory
SET reserved = reserved + $1
WHERE sku = $2
  AND available >= $1
RETURNING reserved;
```

- Check the affected row count; zero means the condition failed.
- Do not read a counter, compute in the application, then write it back without a lock or version check.
- Use `CHECK` constraints as a second line of defense, for example `CHECK (reserved >= 0)`.
- For balances, keep an append-only ledger when auditability matters; a mutable balance alone can hide errors.

## Optimistic concurrency

```sql
UPDATE documents
SET title = $2, version = version + 1, updated_at = now()
WHERE id = $1 AND version = $3;
```

- If zero rows are updated, the client had a stale version; return `409 Conflict` or retry after reload.
- Use a monotonic version column, not `updated_at` alone.
- Optimistic concurrency is good for low-contention edits; it avoids long locks but requires client handling.

## Pessimistic concurrency

- Use `SELECT ... FOR UPDATE` when the decision depends on the current row and the transaction will update it.
- Keep the locked set small and the transaction short.
- Re-check predicates after acquiring the lock if another transaction could have changed them.
- Use `FOR UPDATE` on the parent row for aggregate invariants (for example, a workspace quota) when row-level serialization is acceptable.

## Deadlocks and retries

- Deadlocks are normal under concurrent multi-row updates; handle them, do not just log them.
- Retry only the failed transaction, with jittered exponential backoff and a maximum attempt count.
- Do not retry non-idempotent side effects; make the operation idempotent first.
- Distinguish serialization failures (`40001`) from deadlocks (`40P01`) for metrics.
- Reduce deadlocks by consistent lock ordering, shorter transactions, and narrower lock scope.

## Advisory locks

- Session-level advisory locks are tied to a connection; transaction-level locks are released at commit/rollback.
- Use advisory locks for application-level mutual exclusion (for example, one migration worker or one job per key), not as a replacement for row constraints.
- With connection pooling, session-level advisory locks can leak or release unpredictably; prefer transaction-level locks and verify pooler behavior.
- Always release locks in `finally`/rollback paths; prefer transaction-scoped variants.

## Idempotency and queues

- Store an idempotency key with a unique constraint and the response or resource ID.
- Insert the key and perform the effect in one transaction where possible.
- If the key exists with a different request hash, return a conflict.
- For job queues, use `FOR UPDATE SKIP LOCKED` with a claim timestamp and visibility timeout; ensure crashed workers can be reclaimed.
- Do not use `SKIP LOCKED` when every row must be processed in order; use a queue with explicit ordering guarantees.

## Long transactions

- Long transactions hold snapshots, bloat tables, block vacuum, and increase lock contention.
- Never leave a transaction open while waiting on a network call, user action, or sleep.
- Monitor `pg_stat_activity` for `idle in transaction` and set `idle_in_transaction_session_timeout` where appropriate.
- Batch large updates into smaller transactions with a resumable cursor.

## Deliverables

- Unit-of-work and transaction boundaries.
- Chosen isolation level and retry policy.
- Locking strategy and lock order.
- Idempotency key design.
- Concurrency test scenarios.
- Monitoring signals.

## Validation gates

- [ ] The invariant is protected by a constraint, atomic SQL, or a lock.
- [ ] Transaction boundaries contain only related writes.
- [ ] No external calls or user waits occur inside a transaction.
- [ ] Isolation level matches the consistency requirement.
- [ ] Serialization and deadlock failures have a bounded retry policy.
- [ ] Locks are minimal and consistently ordered.
- [ ] Counters use atomic updates.
- [ ] Retryable writes are idempotent.
- [ ] Concurrent tests prove the invariant under interleaving.
- [ ] Long-transaction and lock-wait monitoring exists.

## Anti-patterns

- Read-modify-write without a lock, version check, or atomic SQL.
- Using `SERIALIZABLE` everywhere and ignoring retries.
- Holding a transaction open during HTTP calls.
- Locking entire tables to protect a single row.
- Assuming application checks prevent concurrent duplicates.
- Session-level advisory locks behind a transaction pooler.
- Retrying non-idempotent operations blindly.
- Ignoring deadlock metrics.

## Cross-references

- `postgresql-constraints-integrity` for invariants enforced by the database.
- `postgresql-multitenancy-architecture` for tenant context and RLS under pooling.
- `postgresql-testing-schema-validation` for concurrency tests.
- `postgresql-monitoring-capacity-planning` for lock and transaction monitoring.
- `postgresql-migrations-schema-evolution` for transaction restrictions in DDL.

## References

- Transaction isolation: https://www.postgresql.org/docs/current/transaction-iso.html
- Explicit locking: https://www.postgresql.org/docs/current/explicit-locking.html
- MVCC: https://www.postgresql.org/docs/current/mvcc.html
- SELECT locking clause: https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE
- Advisory locks: https://www.postgresql.org/docs/current/functions-admin.html#FUNCTIONS-ADVISORY-LOCKS
