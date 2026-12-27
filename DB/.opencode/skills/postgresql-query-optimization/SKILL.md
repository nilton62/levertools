---
name: postgresql-query-optimization
description: Use when a PostgreSQL query is slow or needs review, including EXPLAIN and EXPLAIN ANALYZE, scan and join strategies, CTE behavior, aggregation, window functions, pagination, prepared statements, and N+1 patterns. Pairs with postgresql-indexing-strategy and postgresql-monitoring-capacity-planning.
---

# PostgreSQL Query Optimization

## Mission

Improve query performance from evidence, not intuition. Read the plan, compare estimated and actual rows, understand buffers and loops, then change the smallest thing that addresses the bottleneck.

## Use this skill when

- A query or endpoint is slow or unpredictable.
- Choosing between query shapes, joins, or pagination strategies.
- Reviewing ORM-generated SQL for N+1, missing predicates, or unbounded reads.
- Investigating a plan that changed after statistics, data growth, or a version upgrade.
- Tuning a reporting or analytics query without harming transactional load.

Do not use this skill to choose an index in isolation; load `postgresql-indexing-strategy` once the plan identifies the access path.

## Required inputs

- The exact SQL, including parameter values that matter.
- Table and index definitions, row counts, and column statistics.
- The business latency target and acceptable resource cost.
- Whether the query is read-only or writes data.
- Target PostgreSQL version from `SHOW server_version_num`.

## Safety rules for EXPLAIN

- `EXPLAIN` plans without executing. Start there.
- `EXPLAIN ANALYZE` executes the statement. Never run it casually on a production write, a destructive statement, or an unbounded query.
- For DML, use a transaction and roll back if the side effects are acceptable to test:

```sql
BEGIN;
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
UPDATE ...;
ROLLBACK;
```

This still takes locks and consumes resources. Prefer a clone or read replica, and confirm the statement is safe before executing.

- Use `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` when you need machine-readable plans.
- Do not run `EXPLAIN ANALYZE` on a query that can send email, call external services, or trigger irreversible triggers.

## Workflow

1. **Define the target.** State latency, rows returned, and frequency. A 2-second query run once a day is different from a 50 ms endpoint.
2. **Capture the real query.** Include literal values or `EXPLAIN` with parameters; generic plans can hide parameter-sensitive behavior.
3. **Read the plan bottom-up.** Identify the largest actual time, rows, loops, and buffer reads.
4. **Compare estimates to actuals.** Large misestimates point to stale statistics, correlation, expressions, or a bad model.
5. **Classify the bottleneck.** Scan, join, sort, aggregation, window, network round trips, or lock waits.
6. **Change one thing.** Add/adjust an index, rewrite a predicate, restructure a join, reduce rows, or change pagination.
7. **Re-measure.** Compare the new plan and buffers on realistic data; check write cost if indexes changed.
8. **Check concurrency.** A plan that is fast alone may be terrible under load or lock contention.
9. **Record the decision.** Note the query shape, index, and expected plan so future changes do not silently regress it.

## Reading plan nodes

| Node | What it means | Common cause |
| --- | --- | --- |
| Seq Scan | Reads the whole table | No usable index, low selectivity, small table, or predicate not sargable |
| Index Scan | Walks an index and fetches heap rows | Selective predicate or ordered access |
| Index Only Scan | Reads only the index | Covering index and good visibility map |
| Bitmap Heap/Index Scan | Builds a bitmap then fetches pages | Moderate selectivity or multiple predicates |
| Nested Loop | For each outer row, probes inner | Small outer set and indexed inner path; bad when outer rows are misestimated |
| Hash Join | Builds a hash of one side | Large unsorted joins; watch memory and spills |
| Merge Join | Sorts both sides and merges | Already-sorted inputs or large joins |
| Sort | Explicit ordering | Missing index for `ORDER BY`, or sort needed for join/aggregation |
| Aggregate | Grouping/counting | Large groups; consider pre-aggregation or narrower input |
| WindowAgg | Window functions | Sorting and framing cost; reduce input early |

Key fields: `actual rows`, `actual time`, `loops`, `Buffers: shared hit/read`, `Rows Removed by Filter`, `Sort Method`, `Batches`, and `Workers Launched`.

## Common fixes

- **Sargable predicates:** avoid wrapping indexed columns in functions (`WHERE lower(email) = ...` needs an expression index) and avoid implicit casts that change the operator.
- **Avoid `SELECT *`:** fetch only needed columns; this enables index-only scans and reduces TOAST reads.
- **Avoid N+1:** batch parent/child loads with `IN`, `ANY`, joins, or `LATERAL`; measure round trips, not only SQL time.
- **Bound results:** add `LIMIT` and a deterministic order. Never expose an unbounded list endpoint.
- **Prefer keyset pagination:** for large ordered sets, use a stable composite cursor such as `(created_at, id) < ($1, $2)` with a matching index. `OFFSET` still scans and discards rows.
- **Use `EXISTS` for existence:** stop scanning after the first match; `IN` with a subquery can be fine but watch NULL semantics.
- **CTEs:** non-recursive, side-effect-free CTEs may be inlined in modern versions; use `MATERIALIZED` only when you need to force a boundary. Verify the plan.
- **Aggregations:** filter and join before grouping; consider partial indexes or summary tables for repeated heavy aggregates.
- **Window functions:** reduce rows before the window; provide an index matching `PARTITION BY`/`ORDER BY` when possible.
- **Joins:** ensure join columns have compatible types and indexes; a cast can disable an index.
- **Subqueries:** prefer `EXISTS` for existence checks; use `LATERAL` deliberately and watch correlated subqueries that execute once per outer row.
- **Sorting and aggregation:** sort/group only when required; reduce rows before aggregation and provide an index for frequent `ORDER BY` paths.
- **Statistics:** run `ANALYZE`; use extended statistics for correlated columns when estimates are consistently wrong.
- **Plan caching:** prepared statements can switch between custom and generic plans. Use `plan_cache_mode` only with evidence.

## Pagination

```sql
-- Keyset pagination; requires an index on (created_at, id)
SELECT id, created_at, name
FROM orders
WHERE (created_at, id) < ($1, $2)
ORDER BY created_at DESC, id DESC
LIMIT 50;
```

- Use a unique tiebreaker; `created_at` alone is not stable.
- Decide NULL ordering explicitly if the cursor column can be NULL.
- Do not mix `OFFSET` with large pages in user-facing endpoints.
- For arbitrary page numbers, consider a bounded window or a server-side cursor; document the trade-off.

## Prepared statements and parameter sensitivity

- Generic plans can be worse for skewed data; custom plans can be better for specific values.
- Do not disable plan caching globally to fix one query.
- Test with representative low, medium, and high cardinality parameters.
- Keep statistics fresh after large data changes.

## Deliverables

- Baseline and optimized plans with key metrics.
- The bottleneck and the change made.
- Index or schema changes required, with write-cost notes.
- Concurrency and pagination implications.
- Regression evidence on realistic data.

## Validation gates

- [ ] The query and parameters are representative.
- [ ] The plan was read with actual rows, loops, and buffers.
- [ ] Estimates were compared with actuals.
- [ ] The change addresses the measured bottleneck.
- [ ] The optimized plan was measured, not assumed.
- [ ] The query remains correct for NULLs, duplicates, and ordering.
- [ ] Pagination is bounded and deterministic.
- [ ] Write and index costs are acceptable.
- [ ] The behavior under concurrent load was considered.
- [ ] Destructive `EXPLAIN ANALYZE` was avoided or safely isolated.

## Anti-patterns

- Adding indexes until the query "feels faster" without reading the plan.
- `SELECT *` in list and detail endpoints.
- Unbounded queries and `OFFSET` pagination on large tables.
- N+1 queries hidden behind an ORM.
- Wrapping indexed columns in functions or casts.
- Using `DISTINCT` to hide duplicate joins.
- Forcing CTE materialization without evidence.
- Running `EXPLAIN ANALYZE` on production writes without a rollback plan.
- Tuning with tiny test data.

## Cross-references

- `postgresql-indexing-strategy` for index design and build safety.
- `postgresql-scalability-partitioning` for pruning and large-table access.
- `postgresql-monitoring-capacity-planning` for `pg_stat_statements` and workload trends.
- `postgresql-jsonb-data-design` for JSONB query and index patterns.
- `postgresql-transactions-concurrency` for lock waits and concurrency effects.

## References

- Using EXPLAIN: https://www.postgresql.org/docs/current/using-explain.html
- EXPLAIN SQL reference: https://www.postgresql.org/docs/current/sql-explain.html
- Performance tips: https://www.postgresql.org/docs/current/performance-tips.html
- Query planning statistics: https://www.postgresql.org/docs/current/planner-optimizer.html
- pg_stat_statements: https://www.postgresql.org/docs/current/pgstatstatements.html
