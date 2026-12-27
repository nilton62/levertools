---
name: postgresql-monitoring-capacity-planning
description: Use when monitoring PostgreSQL workload, slow queries, locks, connections, vacuum, bloat, checkpoints, replication, disk growth, or planning capacity and alert thresholds with pg_stat_activity and pg_stat_statements. Pairs with postgresql-query-optimization and postgresql-backup-disaster-recovery.
---

# PostgreSQL Monitoring and Capacity Planning

## Mission

See the database as a production system: workload, saturation, errors, storage, maintenance, and recovery health. Establish baselines, alert on user impact, and use evidence for capacity decisions.

## Use this skill when

- Setting up PostgreSQL monitoring or dashboards.
- Investigating slow queries, lock waits, or connection saturation.
- Reviewing vacuum, bloat, checkpoints, or transaction ID wraparound.
- Planning storage, memory, CPU, or connection capacity.
- Investigating a performance regression after a deploy or data growth.
- Defining alert thresholds and on-call signals.

Do not use this skill to rewrite a specific query; load `postgresql-query-optimization` for plan analysis.

## Required inputs

- Workload profile: read/write mix, peak QPS, concurrency, batch jobs.
- Current database size, growth rate, and retention.
- Server resources and connection limits.
- SLOs and acceptable latency/error thresholds.
- Replication and backup topology.
- Target PostgreSQL version from `SHOW server_version_num`.

## Signal model

| Area | Signals |
| --- | --- |
| Availability | Up/down, connection failures, replication health, disk full |
| Latency | p50/p95/p99 query time, lock wait time, commit latency |
| Throughput | Transactions/sec, rows/sec, WAL generation, cache hits |
| Errors | Deadlocks, serialization failures, constraint violations, connection resets |
| Saturation | CPU, memory, disk IOPS/throughput, connection slots, WAL/archive lag |
| Maintenance | Dead tuples, vacuum age, analyze age, bloat, wraparound |
| Storage | Database/table/index size, WAL size, backup size, free space |
| Recovery | Backup age, archive failures, replica lag, restore drill status |

## Workflow

1. **Define the SLO.** What latency/error level matters to users?
2. **Capture a baseline.** Normal workload by hour/day, peak, and growth.
3. **Instrument the database.** Enable `pg_stat_statements`, collect `pg_stat_activity`, `pg_stat_database`, locks, vacuum, and replication metrics.
4. **Instrument the OS/storage.** CPU, memory, disk latency, IOPS, free space, network.
5. **Alert on symptoms.** User-facing latency, errors, saturation, disk/connection exhaustion, backup failure.
6. **Investigate with queries.** Use the diagnostic queries below; correlate with deploys, data growth, and batch jobs.
7. **Fix and verify.** Change one thing, measure before/after, and watch for regressions.
8. **Forecast capacity.** Use growth rate and peak headroom, not only current usage.
9. **Review regularly.** Capacity and thresholds drift with product growth.

## Core diagnostic queries

```sql
-- Active sessions, state, waits, and long-running transactions
SELECT pid, usename, application_name, state, wait_event_type, wait_event,
       now() - xact_start AS xact_age, now() - query_start AS query_age,
       left(query, 200) AS query
FROM pg_stat_activity
WHERE pid <> pg_backend_pid()
ORDER BY xact_start NULLS LAST;

-- Blocking chains
SELECT pid, pg_blocking_pids(pid) AS blockers, state, wait_event_type,
       left(query, 200) AS query
FROM pg_stat_activity
WHERE cardinality(pg_blocking_pids(pid)) > 0;

-- Database-level activity
SELECT datname, numbackends, xact_commit, xact_rollback, blks_read, blks_hit,
       tup_returned, tup_fetched, tup_inserted, tup_updated, tup_deleted,
       deadlocks, temp_files, temp_bytes
FROM pg_stat_database
WHERE datname = current_database();
```

`pg_stat_statements` requires the extension and `shared_preload_libraries`; verify it is installed and collecting.

```sql
SELECT calls, total_exec_time, mean_exec_time, rows, shared_blks_hit,
       shared_blks_read, temp_blks_written, left(query, 200) AS query
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 20;
```

Normalize by calls and rows; a high total with one call is different from a high total under heavy traffic.

## Vacuum, analyze, and bloat

```sql
-- Dead tuples, vacuum/analyze recency, and modification volume
SELECT relname, n_live_tup, n_dead_tup, last_vacuum, last_autovacuum,
       last_analyze, last_autoanalyze, n_tup_ins, n_tup_upd, n_tup_del
FROM pg_stat_user_tables
ORDER BY n_dead_tup DESC
LIMIT 20;

-- Table and index sizes
SELECT relname, pg_size_pretty(pg_total_relation_size(relid)) AS total,
       pg_size_pretty(pg_relation_size(relid)) AS heap,
       pg_size_pretty(pg_total_relation_size(relid) - pg_relation_size(relid)) AS indexes
FROM pg_catalog.pg_statio_user_tables
ORDER BY pg_total_relation_size(relid) DESC
LIMIT 20;
```

- Autovacuum must not be disabled without a documented, tested reason. It controls dead tuple cleanup, statistics, and wraparound protection.
- Per-table autovacuum settings can help high-churn or large tables; measure the effect.
- `pgstattuple` can measure bloat more precisely but scans relations and requires the extension.
- Avoid routine `VACUUM FULL`; it takes an exclusive lock and rewrites the table. Use `pg_repack` or a planned maintenance window when necessary.
- Monitor transaction ID age; wraparound prevention is non-negotiable.
- Monitor `last_analyze` and planner estimate quality after large data changes.

## Connections and pooling

- Track `pg_stat_activity` count, active vs idle, and `idle in transaction`.
- Compare `max_connections` with application pool sizes and administrative reserve.
- More connections are not free: each consumes memory and can increase contention.
- Monitor pooler wait time and server-side connection saturation.
- Set `idle_in_transaction_session_timeout` where appropriate to prevent abandoned transactions.
- Keep a reserved path for migrations and emergency administration.

## Checkpoints, WAL, and storage

- Monitor checkpoint frequency, duration, and write volume; frequent checkpoints can indicate undersized WAL or excessive dirty pages.
- Track WAL generation and archive failures. A growing `pg_wal` directory is an incident.
- Alert on disk free space and inode exhaustion before the database stops.
- Include table/index bloat, WAL, backups, replicas, and temporary files in capacity estimates.
- Plan storage headroom for vacuum, index builds, and restore operations.

## Replication and recovery

- Monitor replication lag in bytes and time, not only "replica up".
- Alert on archive command failures and backup age.
- Verify replicas can serve the read traffic they receive.
- Test failover and restore drills; monitoring is not a substitute for recovery validation.
- Track backup duration and restore duration against RTO.

## Capacity planning method

1. Establish current peak and average usage.
2. Measure growth per week/month for data, indexes, WAL, and connections.
3. Forecast to the next hardware/renewal horizon with a safety margin.
4. Monitor memory explicitly: `shared_buffers`, per-operation `work_mem`, OS page cache, and swap. `work_mem` applies per sort/hash operation, so raising it globally can multiply memory under concurrency.
5. Identify the limiting resource (CPU, IOPS, memory, connections, storage, WAL, replication).
6. Model the effect of product launches, batch jobs, and retention changes.
7. Set alert thresholds with enough lead time to act.
8. Revisit after major schema or traffic changes.

## Alerting guidance

- Alert on user impact and imminent exhaustion, not every metric.
- Use multi-window conditions to avoid flapping (for example, p95 latency high for 5 minutes).
- Separate warning and critical thresholds.
- Include runbook links and owning team.
- Review alert noise; delete alerts nobody acts on.
- Do not set thresholds from generic internet examples; derive them from your baseline and SLO.

## Deliverables

- Monitoring inventory and dashboards.
- Baseline and capacity forecast.
- Alert thresholds with rationale.
- Vacuum/bloat/wraparound review.
- Lock, connection, replication, and backup health checks.
- Performance regression investigation notes.

## Validation gates

- [ ] `pg_stat_statements` and core statistics are enabled and retained.
- [ ] Slow queries are ranked by total and mean impact.
- [ ] Connection saturation and idle-in-transaction are monitored.
- [ ] Lock waits and deadlocks are visible.
- [ ] Autovacuum health, dead tuples, and wraparound are monitored.
- [ ] Table/index/WAL/backup storage growth is tracked.
- [ ] Replication lag and archive failures are monitored.
- [ ] Alerts are tied to SLOs and have runbooks.
- [ ] Capacity forecast includes peak headroom and growth.
- [ ] A restore/failover drill has been performed.

## Anti-patterns

- Monitoring only CPU and disk.
- Alerting on every metric with no action.
- Disabling autovacuum to avoid IO.
- Ignoring `idle in transaction`.
- Using average query time without percentiles or call volume.
- Treating replication lag as zero because the replica is connected.
- Capacity planning from current size only.
- Routine `VACUUM FULL` in production without a plan.
- No baseline, so regressions are invisible.

## Cross-references

- `postgresql-query-optimization` for query and plan analysis.
- `postgresql-indexing-strategy` for index usage and bloat.
- `postgresql-scalability-partitioning` for growth and connection strategy.
- `postgresql-backup-disaster-recovery` for backup and restore health.
- `postgresql-transactions-concurrency` for lock and transaction behavior.

## References

- Monitoring database activity: https://www.postgresql.org/docs/current/monitoring.html
- Statistics views: https://www.postgresql.org/docs/current/monitoring-stats.html
- pg_stat_statements: https://www.postgresql.org/docs/current/pgstatstatements.html
- Routine vacuuming: https://www.postgresql.org/docs/current/routine-vacuuming.html
- WAL configuration: https://www.postgresql.org/docs/current/wal-configuration.html
- Disk usage: https://www.postgresql.org/docs/current/diskusage.html
