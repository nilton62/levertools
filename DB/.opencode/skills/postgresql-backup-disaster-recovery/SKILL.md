---
name: postgresql-backup-disaster-recovery
description: Use when designing or reviewing PostgreSQL backups, pg_dump and pg_restore, physical backups, WAL archiving, point-in-time recovery, retention, restore drills, replication, or disaster recovery for RPO and RTO. Pairs with postgresql-migrations-schema-evolution and postgresql-monitoring-capacity-planning.
---

# PostgreSQL Backup and Disaster Recovery

## Mission

Restore the business, not just the files. A backup is reliable only after a successful restore has been tested. Design backups around explicit recovery objectives, independent failure domains, and a rehearsed runbook.

## Use this skill when

- Designing a backup strategy for a new database.
- Reviewing RPO/RTO, retention, encryption, or offsite storage.
- Planning point-in-time recovery or a major migration.
- Testing a restore or disaster recovery drill.
- Responding to corruption, accidental deletion, or ransomware.
- Evaluating replication as a backup substitute.

## Required inputs

- Recovery point objective (RPO): maximum acceptable data loss.
- Recovery time objective (RTO): maximum acceptable downtime.
- Data size, change rate, and retention/legal requirements.
- Database version, extensions, roles, and required restore targets.
- Failure domains: primary host, storage, region, account, credentials.
- Target PostgreSQL version from `SHOW server_version_num`.

## Backup types

| Type | What it captures | Restore granularity | Use |
| --- | --- | --- | --- |
| Logical `pg_dump` | Database objects and data as SQL/custom archive | Database, schema, table | Upgrades, small/medium databases, selective restores |
| Physical base backup | Data directory plus WAL | Whole cluster, PITR | Large databases, fast full-cluster recovery |
| WAL archiving + PITR | Continuous WAL segments | Any point within retention | RPO near zero, corruption recovery |
| Storage snapshot | Block-level volume | Volume/cluster | Fast infrastructure recovery; must be crash-consistent |
| Replica | A live copy | Failover/read scaling | Availability, not a historical backup |

Rules:

- A replica is not a backup. It replicates corruption, accidental deletes, and ransomware quickly.
- A snapshot alone is not a backup unless it is tested, retained independently, and protected from deletion.
- Logical dumps do not guarantee PITR; physical backups plus WAL do.
- Test restoring roles, extensions, ownership, and permissions, not just tables.

## Workflow

1. **Set RPO and RTO.** Write them down and get product/security agreement.
2. **Choose the backup combination.** Usually a periodic physical base backup + continuous WAL archiving + logical dumps for portability/selective restore.
3. **Automate and monitor.** Schedule backups, verify completion, alert on failure, and track backup age.
4. **Encrypt and isolate.** Encrypt at rest and in transit; store copies outside the primary failure domain; restrict access.
5. **Protect retention.** Apply retention/GFS policy; protect against deletion and ransomware with immutable or offline copies.
6. **Document the runbook.** Exact commands, credentials source, restore target, validation steps, and escalation.
7. **Rehearse restores.** Restore to a separate instance on a schedule; measure actual RTO; verify data and application behavior.
8. **Test PITR.** Recover to a timestamp before a simulated bad migration/delete and verify row counts and consistency.
9. **Review after changes.** New extensions, roles, partitions, or storage engines require backup/restore updates.

## Logical backup commands

```bash
# Custom-format dump; compressed and flexible for pg_restore
pg_dump --format=custom --file=app.dump "$DATABASE_URL"

# List archive contents without restoring
pg_restore --list app.dump

# Restore into a fresh database; --clean is destructive, use deliberately
pg_restore --dbname="$RESTORE_URL" --no-owner --no-privileges app.dump
```

- Use `--no-owner`/`--no-privileges` when restoring into a differently owned environment; recreate roles and grants separately.
- `pg_dump` takes a consistent snapshot but can hold locks and add load; schedule and monitor.
- Large databases may be too slow for logical dumps; physical backups are usually better.
- Test restore time, not only dump time.

## Physical backup and PITR

A typical PostgreSQL PITR setup requires:

- `wal_level = replica` or `logical` as required.
- `archive_mode = on`.
- A reliable `archive_command` (or `archive_library` where supported) that ships WAL off-host and does not lose files.
- A base backup taken with `pg_basebackup` or a tested physical backup tool.
- A recovery configuration (`restore_command`, recovery target) and a tested restore procedure.

```bash
pg_basebackup --pgdata=/backup/base --format=tar --gzip --wal-method=stream --progress
```

- WAL archiving must be monitored for failures and gaps; a broken archive is an untested backup.
- Keep base backups and WAL in independent storage from the primary.
- Verify the backup tool supports your PostgreSQL version and extensions.
- PITR recovery targets are only as precise as the archived WAL and the timeline; test the exact procedure.

## Retention and protection

- Define daily/weekly/monthly retention and legal hold requirements.
- Keep at least one copy outside the primary region/account/failure domain.
- Encrypt backups with keys managed outside the backup itself; rotate keys with a documented plan.
- Restrict restore and delete permissions; use separate roles for backup, restore, and administration.
- Protect against ransomware with immutability, object lock, offline copies, or air-gapped retention where required.
- Monitor backup age, size anomalies, and archive failures.

## Restore validation

A restore is successful only when:

- The instance starts and accepts connections.
- Roles, schemas, extensions, and ownership are correct.
- Row counts and critical business invariants match expectations.
- Indexes and constraints are valid; no invalid indexes remain.
- The application can run read/write smoke tests.
- The measured restore time meets the RTO.
- The recovered point meets the RPO and the intended target time.

Run restores on a schedule, not only during incidents. Record the actual RTO and issues found.

## Disaster recovery runbook outline

1. Declare the incident and freeze destructive automation.
2. Identify the recovery target (latest, timestamp, or transaction).
3. Provision an isolated restore environment.
4. Restore the base backup and apply WAL to the target.
5. Validate data, roles, extensions, and application connectivity.
6. Re-point the application with a controlled cutover.
7. Preserve evidence and logs for the post-incident review.
8. Rebuild backups/replication and verify them before closing.

## Deliverables

- RPO/RTO and retention policy.
- Backup architecture and failure-domain diagram.
- Encryption/key management and access controls.
- Restore/PITR runbook.
- Restore drill schedule and latest results.
- Monitoring and alerting for backup and archive failures.

## Validation gates

- [ ] RPO and RTO are documented and agreed.
- [ ] Backups are automated and monitored.
- [ ] At least one copy is outside the primary failure domain.
- [ ] Backups are encrypted and access-controlled.
- [ ] WAL archiving is monitored for gaps/failures.
- [ ] A restore has been tested on a separate instance.
- [ ] PITR has been tested to a specific target.
- [ ] Roles, extensions, and privileges restore correctly.
- [ ] Actual RTO is measured and acceptable.
- [ ] Retention and deletion protection are documented.

## Anti-patterns

- Treating a replica as a backup.
- Backups stored only on the primary host or same account.
- Never testing a restore.
- Assuming `pg_dump` provides PITR.
- Ignoring WAL archive failures.
- Backups encrypted with keys stored beside them.
- No retention or legal-hold policy.
- Restoring without validating roles, extensions, or application behavior.
- Deleting backups automatically with no protection against ransomware.

## Cross-references

- `postgresql-migrations-schema-evolution` for pre-migration backups and destructive changes.
- `postgresql-monitoring-capacity-planning` for backup/archive health and storage growth.
- `postgresql-database-security` for encryption and access control.
- `postgresql-scalability-partitioning` for partition-aware backup/restore.
- `postgresql-testing-schema-validation` for restore smoke tests.

## References

- Backup and restore: https://www.postgresql.org/docs/current/backup.html
- Continuous archiving and PITR: https://www.postgresql.org/docs/current/continuous-archiving.html
- pg_dump: https://www.postgresql.org/docs/current/app-pgdump.html
- pg_restore: https://www.postgresql.org/docs/current/app-pgrestore.html
- pg_basebackup: https://www.postgresql.org/docs/current/app-pgbasebackup.html
