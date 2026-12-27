---
name: postgresql-indexing-strategy
description: Use when designing, reviewing, or pruning PostgreSQL indexes based on real query patterns, including B-tree, hash, GIN, GiST, BRIN, composite, partial, expression, covering, unique, and foreign-key indexes. Pairs with postgresql-query-optimization and postgresql-monitoring-capacity-planning.
---

# PostgreSQL Indexing Strategy

## Mission

Create the smallest set of indexes that makes important queries fast without imposing unnecessary write, storage, and maintenance cost. Indexes are a performance contract with specific queries, not decoration on columns.

## Use this skill when

- A table has slow reads, missing indexes, or too many indexes.
- Choosing an index type or column order.
- Reviewing foreign-key columns, uniqueness, or soft-delete queries.
- Planning a concurrent index build or index cleanup.
- Investigating index bloat or write amplification.

Do not use this skill to diagnose a query plan in depth; load `postgresql-query-optimization` for plan analysis and then return here to implement the fix.

## Required inputs

- The exact queries or query shapes that matter, including predicates, joins, ordering, and limits.
- Estimated row counts and column cardinality/selectivity.
- Read/write ratio and write latency sensitivity.
- Existing indexes and their usage statistics.
- Target PostgreSQL version from `SHOW server_version_num`.

## Workflow

1. **Collect query evidence.** Get real SQL and realistic parameter values. Do not index a hypothetical query.
2. **Measure the baseline.** Run `EXPLAIN (ANALYZE, BUFFERS)` on a safe copy or with a read-only plan. Record scan type, rows, loops, and buffers.
3. **Identify the access path.** Equality, range, sort, join, containment, nearest-neighbor, or uniqueness.
4. **Choose the index type.** Match the operator class and data distribution to the access path.
5. **Choose columns and order.** For B-tree, put equality predicates first, then the range/sort columns; verify with the plan.
6. **Consider partial, expression, or covering indexes.** Use only when they materially reduce size or visits.
7. **Check redundancy.** Remove indexes that are prefixes of a wider index or duplicate a unique constraint.
8. **Validate on realistic data.** Re-run the plan and compare buffers and latency, not just "index used".
9. **Plan the build.** Use `CREATE INDEX CONCURRENTLY` where appropriate and understand its transaction restrictions.
10. **Monitor.** Track usage, size, bloat, and write cost; remove unused indexes deliberately.

## Index type selection

| Type | Best for | Watch out for |
| --- | --- | --- |
| B-tree | Equality, range, sorting, prefix `LIKE 'x%'` with a pattern operator class, most joins | Default choice; column order matters |
| Hash | Equality only | No range/sort; rarely better than B-tree |
| GIN | Arrays, JSONB containment, full-text, trigram | Expensive updates; pending list; large indexes |
| GiST | Geometric, range, nearest-neighbor, exclusion constraints | Lossy results require recheck; operator-class choice |
| BRIN | Very large, naturally ordered tables (time, append-only) | Tiny index but only useful when correlation is high |
| SP-GiST | Non-balanced spatial/text structures | Specialized; verify operator support |

## B-tree composite index order

- Equality columns first, then range columns, then sort columns.
- A leading column with low selectivity can still be correct when every query filters it (for example `tenant_id`).
- An index on `(a, b)` supports filters on `a` and `(a, b)`, not efficiently on `b` alone.
- `ORDER BY` can use an index only when the ordering matches the index direction and preceding equality columns are fixed.
- Do not assume a "most selective column first" rule; the query shape and equality/range mix decide.
- Consider `INCLUDE` columns for index-only scans, but keep the key narrow and verify heap fetches with `EXPLAIN (ANALYZE, BUFFERS)`.

## Partial, expression, and unique indexes

- **Partial index:** index only the rows the query touches, for example `WHERE deleted_at IS NULL` or `WHERE status = 'pending'`. The query predicate must imply the index predicate.
- **Expression index:** index a deterministic expression such as `lower(email)`; queries must use the same expression to match.
- **Unique index:** enforce business identity; prefer a unique constraint when it is a constraint, and a unique index when it is an implementation detail.
- **Partial unique index:** enforce uniqueness among active rows, for example `UNIQUE (workspace_id, slug) WHERE deleted_at IS NULL`.
- **Covering index:** add non-key columns with `INCLUDE`; verify the planner can actually perform an index-only scan and that visibility map health is good.

## Foreign keys and joins

- PostgreSQL does not automatically create an index on the referencing side of a foreign key.
- Index the referencing column when parent deletes/updates must find children, or when joins filter by it.
- Composite foreign keys need an index whose leading columns match the referenced lookup pattern.
- Index the referenced side if it is not already a primary key or unique constraint.

## Index cost and maintenance

- Every index adds write amplification, cache pressure, and vacuum work.
- Duplicate and prefix-redundant indexes are common after feature churn; audit them.
- Keep `fillfactor` default unless you have a measured reason; lower it only for update-heavy pages.
- Index bloat can make a correct index slow; monitor size and rebuild with `REINDEX CONCURRENTLY` when appropriate.
- `CREATE INDEX CONCURRENTLY` cannot run inside a transaction block, can leave an invalid index after failure, and has restrictions on partitioned tables in some versions. Verify the target version and clean up invalid indexes.
- Dropping an index takes an Access Exclusive lock; plan it like a migration.

## Useful inspection queries

```sql
-- Index definitions and sizes
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY schemaname, tablename, indexname;

-- Usage counters (reset at server start or by pg_stat_reset)
SELECT relname, indexrelname, idx_scan, idx_tup_read, idx_tup_fetch
FROM pg_stat_user_indexes
ORDER BY idx_scan ASC, pg_relation_size(indexrelid) DESC;
```

Usage counters are evidence, not proof. An index with zero scans may still be required for a rare critical query or a constraint.

## Deliverables

- Query-to-index mapping.
- Index type, columns, order, predicate, and include columns.
- Redundant-index removal list.
- Build plan with locking and concurrency notes.
- Expected write/storage cost and monitoring plan.

## Validation gates

- [ ] Every new index maps to a named query or constraint.
- [ ] The index type matches the operators used.
- [ ] Composite column order matches equality, range, and sort patterns.
- [ ] Foreign-key referencing columns have an indexing decision.
- [ ] Partial/expression indexes have matching query predicates/expressions.
- [ ] Redundant and prefix-redundant indexes are removed or justified.
- [ ] The plan was checked with realistic data and `BUFFERS`.
- [ ] Write and storage costs are acceptable.
- [ ] Build and drop operations have a lock-safe plan.

## Anti-patterns

- Indexing every column "just in case".
- Creating an index before knowing the query.
- Duplicate indexes with different names.
- A separate index on every prefix of a composite index.
- Assuming an index is used because it exists.
- Partial indexes whose predicate the query cannot prove.
- Expression indexes that queries do not match.
- Forgetting foreign-key indexes.
- Building large indexes with a plain `CREATE INDEX` in a busy production window.

## Cross-references

- `postgresql-query-optimization` for reading plans and rewriting queries.
- `postgresql-scalability-partitioning` for per-partition indexing and pruning.
- `postgresql-migrations-schema-evolution` for concurrent index builds.
- `postgresql-monitoring-capacity-planning` for usage and bloat metrics.
- `postgresql-jsonb-data-design` for GIN and expression indexes on JSONB.

## References

- PostgreSQL indexes: https://www.postgresql.org/docs/current/indexes.html
- Index types: https://www.postgresql.org/docs/current/indexes-types.html
- Multicolumn indexes: https://www.postgresql.org/docs/current/indexes-multicolumn.html
- Partial indexes: https://www.postgresql.org/docs/current/indexes-partial.html
- Expression indexes: https://www.postgresql.org/docs/current/indexes-expressional.html
- CREATE INDEX: https://www.postgresql.org/docs/current/sql-createindex.html
