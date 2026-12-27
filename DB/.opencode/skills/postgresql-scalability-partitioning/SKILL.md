---
name: postgresql-scalability-partitioning
description: Use when planning PostgreSQL growth, table partitioning, retention and archival, connection pooling, read replicas, or write-scaling limits for high-volume SaaS workloads. Pairs with postgresql-query-optimization, postgresql-indexing-strategy, and postgresql-monitoring-capacity-planning.
---

# PostgreSQL Scalability and Partitioning

## Mission

Scale PostgreSQL with measured bottlenecks and operational simplicity. Partitioning, replicas, and pooling are architectural commitments with maintenance costs; use them only when the workload and retention model justify them.

## Use this skill when

- A table is large enough that vacuum, indexing, or retention is becoming painful.
- Designing time-based retention or archival.
- Choosing between partitioning strategies.
- Evaluating PgBouncer or another connection pooler.
- Planning read replicas or assessing write-scaling limits.
- Reviewing a proposal to shard or partition prematurely.

Do not use this skill to tune a single query; load `postgresql-query-optimization` first. Do not use it to plan backups; load `postgresql-backup-disaster-recovery`.

## Required inputs

- Table sizes, row counts, growth rate, and retention requirements.
- Query patterns, especially predicates on candidate partition keys.
- Write rate, read rate, and latency targets.
- Maintenance windows and operational capacity.
- Connection count, pooler behavior, and application session assumptions.
- Target PostgreSQL version from `SHOW server_version_num`.

## Decision order

1. Fix queries and indexes.
2. Fix schema and data volume (archive, purge, narrow hot tables).
3. Improve vacuum/statistics and connection management.
4. Add read replicas for read-heavy workloads.
5. Partition for lifecycle or pruning needs.
6. Consider sharding only when a single primary cannot meet the documented requirement.

Do not skip to step 5 or 6.

## Partitioning

### When partitioning is justified

- Time-based retention requires dropping whole ranges cheaply.
- Queries consistently filter on a partition key and pruning is effective.
- A table is too large for efficient vacuum, indexing, or maintenance.
- Data has a natural, stable partition key (time, tenant group, region, category).
- The operational team can manage partition creation, monitoring, and archiving.

### When it is not

- The table is small or growth is uncertain.
- Queries do not filter on the partition key.
- You will create thousands of tiny partitions.
- You cannot automate partition creation and retention.
- The main problem is a missing index or a bad query.

### Strategies

| Strategy | Use when | Notes |
| --- | --- | --- |
| Range | Time-series, retention by period | Most common; requires future partition creation |
| List | Discrete categories or regions | Risk of hot partitions and default-partition growth |
| Hash | Even distribution with no natural range | Good for spreading writes; poor for range retention |

### Design rules

- The partition key must be part of every primary key and unique constraint on the partitioned table. PostgreSQL cannot enforce global uniqueness without it.
- Foreign keys to and from partitioned tables have version-dependent support and locking implications; verify the target version.
- Create indexes on the partitioned parent; PostgreSQL creates matching indexes on partitions. Concurrent index builds on partitioned tables have restrictions; verify.
- Plan a default partition only if you can monitor and split it; an unmonitored default becomes a growing hot spot.
- Automate creation ahead of need and retention by `DETACH`/`DROP`. `DETACH PARTITION CONCURRENTLY` is available in newer versions but still has locking and version constraints; verify.
- Keep partition count manageable. Hundreds or thousands of partitions increase planning time, catalog size, and autovacuum overhead.
- Ensure queries include the partition key. Otherwise pruning cannot remove partitions.
- `enable_partition_pruning` should remain on unless you have a measured reason.

### Retention pattern

```sql
-- Conceptual range partitioning; adapt names and bounds to the domain.
CREATE TABLE events (
  id bigint GENERATED ALWAYS AS IDENTITY,
  occurred_at timestamptz NOT NULL,
  payload jsonb NOT NULL,
  PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);

CREATE TABLE events_2026_01 PARTITION OF events
  FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
```

- Retention drops or detaches old partitions instead of running a massive `DELETE`.
- Archival must copy data before detach/drop when retention requires it.
- Backups and restore procedures must include all partitions and future partition DDL.

## Connection pooling

- PostgreSQL uses one backend process per connection; connection count is a hard capacity constraint.
- PgBouncer in transaction pooling mode is common for high-concurrency applications.
- Transaction mode does not preserve session state across transactions: session-level `SET`, advisory locks, `LISTEN`, prepared statement assumptions, and temporary tables may break. Verify pooler and driver behavior.
- For RLS or tenancy, set tenant context with `set_config(..., true)` inside the transaction, not with a session-level `SET` that can leak across pooled clients.
- Size the pool from database CPU, memory, and query concurrency; more connections can reduce throughput.
- Keep a small direct connection path for migrations and administration.
- Monitor pool wait time and server connection saturation.

## Read replicas and write scaling

- Replicas help read-heavy workloads but introduce replication lag and read-after-write inconsistency.
- Route only queries that tolerate lag to replicas; keep critical reads and writes on the primary.
- Plan failover, promotion, connection re-routing, and replica rebuilds.
- PostgreSQL primary write capacity is vertical by default. Sharding adds cross-shard transactions, rebalancing, and operational complexity; do not adopt it without a measured ceiling.
- Partitioning is not sharding; all partitions still share one primary unless distributed separately.

## Storage and capacity

- Estimate row size, index size, TOAST, WAL, backups, and growth headroom.
- Keep hot tables narrow; move large payloads to object storage or separate tables.
- Monitor table and index growth, bloat, and transaction ID wraparound.
- Plan autovacuum per partitioned table and per high-churn table; global settings may not fit all.
- Capacity plans must include replicas, backups, and maintenance overhead, not only primary data size.

## Deliverables

- Measured bottleneck and why simpler fixes are insufficient.
- Partition strategy, key, bounds, automation, and retention procedure.
- Index and constraint implications.
- Pooling mode, sizing, and session-state constraints.
- Replica routing and lag tolerance.
- Capacity estimate and monitoring plan.

## Validation gates

- [ ] Simpler fixes (queries, indexes, archival) were evaluated first.
- [ ] The partition key is present in queries and unique constraints.
- [ ] Partition creation and retention are automated.
- [ ] Partition count and maintenance overhead are acceptable.
- [ ] Foreign keys and unique constraints were reviewed for version support.
- [ ] Pooling mode is compatible with session state, prepared statements, and RLS context.
- [ ] Replica reads tolerate lag and have a fallback.
- [ ] Backup/restore covers all partitions.
- [ ] Capacity includes indexes, WAL, replicas, and backups.

## Anti-patterns

- Partitioning before measuring.
- Partitioning by a column queries do not filter.
- One partition per tenant by default.
- Unbounded default partitions with no split plan.
- Using a session-level `SET` for tenant context behind a transaction pooler.
- Assuming a read replica is always current.
- Treating partitioning as sharding.
- Scaling connections instead of fixing slow queries.
- Ignoring autovacuum on high-churn partitions.

## Cross-references

- `postgresql-query-optimization` for pruning-friendly queries and plan checks.
- `postgresql-indexing-strategy` for partition indexes and concurrent builds.
- `postgresql-migrations-schema-evolution` for partition DDL and lock safety.
- `postgresql-backup-disaster-recovery` for partition-aware backups.
- `postgresql-monitoring-capacity-planning` for growth and saturation evidence.
- `postgresql-multitenancy-architecture` for tenant-aware pooling and RLS context.

## References

- Table partitioning: https://www.postgresql.org/docs/current/ddl-partitioning.html
- Partition pruning: https://www.postgresql.org/docs/current/ddl-partitioning.html#DDL-PARTITION-PRUNING
- Connection settings: https://www.postgresql.org/docs/current/runtime-config-connection.html
- Resource configuration: https://www.postgresql.org/docs/current/runtime-config-resource.html
- High availability and replication: https://www.postgresql.org/docs/current/high-availability.html
