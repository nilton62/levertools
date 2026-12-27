---
name: postgresql-testing-schema-validation
description: Use when validating PostgreSQL schemas, constraints, migrations, transactions, concurrency, tenant isolation, RLS policies, fixtures, or realistic datasets with integration tests against a real PostgreSQL instance. Pairs with postgresql-constraints-integrity and postgresql-multitenancy-architecture.
---

# PostgreSQL Testing and Schema Validation

## Mission

Prove that the schema and its invariants hold under real PostgreSQL behavior. Mocked database tests are useful for application logic, but they cannot validate constraints, locks, RLS, extensions, or migration behavior.

## Use this skill when

- Adding tests for a new schema, constraint, or migration.
- Testing deletion behavior, uniqueness, or referential integrity.
- Testing concurrent updates, deadlocks, or idempotency.
- Testing RLS and tenant isolation.
- Building fixtures or realistic datasets.
- Reviewing a test suite that mocks the database.

## Required inputs

- The invariant or behavior under test.
- The real PostgreSQL version, extensions, and roles used in production.
- Migration history and the previous schema version.
- Test isolation strategy and available CI infrastructure.
- Target PostgreSQL version from `SHOW server_version_num`.

## Test layers

| Layer | What it proves | Requirements |
| --- | --- | --- |
| Schema/static checks | Objects, types, constraints, indexes exist as intended | Migration applied to a fresh database |
| Integration | Real SQL behavior, constraints, transactions | Real PostgreSQL, not a mock |
| Migration | Upgrade from previous schema and data | Realistic predecessor + data |
| Concurrency | Locks, deadlocks, lost updates, idempotency | Multiple connections/sessions |
| Security/RLS | Policies and privileges as the application role | Non-superuser role, `FORCE RLS` |
| Performance smoke | Critical plans and query latency | Realistic volume or representative data |

Use a real PostgreSQL instance for integration, concurrency, RLS, extensions, and migration tests. PGlite or an in-memory substitute is not proof of PostgreSQL behavior for these concerns. If a lightweight engine is used for fast unit tests, keep a real-PostgreSQL gate.

## Workflow

1. **List invariants.** Convert business rules into explicit assertions.
2. **Choose the cheapest layer.** Static checks for existence, integration for behavior, concurrency for races.
3. **Provision a clean database.** Apply all migrations from zero; optionally seed deterministic fixtures.
4. **Test positive and negative cases.** Valid writes succeed; invalid writes fail with the expected SQLSTATE/constraint.
5. **Test deletion and updates.** Verify `ON DELETE`, `ON UPDATE`, soft delete, and uniqueness after state changes.
6. **Test transactions.** Confirm rollback, commit, savepoints, and retry behavior.
7. **Test concurrency with two sessions.** Interleave operations and assert the invariant and the expected failure/retry.
8. **Test RLS as the real role.** Attempt cross-tenant reads and writes; assert denial and no leakage.
9. **Test migrations from a previous version.** Include data, not just an empty schema.
10. **Make tests deterministic and isolated.** No shared mutable database state between tests.

## Schema and constraint tests

Examples of assertions:

- A duplicate business key is rejected by the named unique constraint.
- A child row cannot reference a missing parent.
- Deleting a parent follows the intended `CASCADE`/`RESTRICT` behavior.
- A `CHECK` rejects invalid states and accepts boundary values.
- A partial unique index allows a new active row after soft delete.
- A composite tenant key prevents cross-tenant references.
- An exclusion constraint rejects overlapping ranges but accepts touching ranges.
- A `NOT NULL` column rejects NULL.
- An index exists for a critical foreign key or query.

Assert the specific constraint or SQLSTATE where possible; a generic "insert failed" hides the reason.

## Transaction and concurrency tests

- Use at least two independent connections for concurrency tests.
- Test lost-update prevention: two read-modify-write attempts must not both succeed silently.
- Test serialization/deadlock retries: force a conflict and verify the retry policy.
- Test idempotency: the same key twice returns the same result and creates one effect.
- Test queue claiming: two workers must not process the same row.
- Keep concurrency tests small and deterministic; avoid timing-based sleeps where a barrier/lock can coordinate.
- Run them in CI against real PostgreSQL; skip only with an explicit reason.

## RLS and tenancy tests

- Connect as the actual application role, not a superuser or table owner.
- Set tenant context per transaction exactly as the application does.
- Verify `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies independently.
- Attempt to update a row's tenant to another tenant; it must fail.
- Verify joins, views, functions, reports, and jobs cannot leak another tenant's rows.
- Test with at least two tenants and overlapping business keys.
- Verify `FORCE ROW LEVEL SECURITY` behavior for the owner role where applicable.

## Regression tests

- Every fixed data-integrity or concurrency bug gets a test that fails on the old behavior and passes on the fix.
- Keep regression fixtures minimal and named for the incident or invariant they protect.
- Run regression tests against real PostgreSQL so they exercise the same constraints and locking behavior as production.

## Migration tests

- Apply migrations from zero and assert the final schema.
- Apply from the previous production schema and a realistic data snapshot.
- Run the migration twice where idempotency is claimed; assert no corruption.
- Test backfills on a subset with boundary cases (NULLs, duplicates, large rows).
- Verify invalid indexes are cleaned up and constraints are validated.
- Test the rollback/forward-fix path where one exists.
- Measure duration and locks on a production-like dataset.

## Fixtures and data

- Use deterministic IDs and timestamps for reproducible assertions.
- Build factories that create valid aggregates, not isolated rows with broken references.
- Keep fixtures small by default; use a separate realistic-volume suite for performance.
- Clean up with transaction rollback per test or a fresh schema/database; avoid cross-test order dependence.
- Do not use production personal data in test fixtures.
- Seed only the data the test needs; overly broad fixtures hide coupling.

## CI requirements

- Pin the PostgreSQL major version used in CI to the production target.
- Install required extensions and roles in the test image.
- Run migrations before tests; fail on drift.
- Run integration/concurrency/RLS tests as a required gate.
- Publish failure SQL and minimal repro data on assertion errors.
- Keep unit tests fast and database tests focused; do not duplicate every assertion at every layer.

## Deliverables

- Invariant-to-test matrix.
- Real-PostgreSQL test environment and role setup.
- Migration and concurrency test cases.
- RLS/tenant isolation test cases.
- CI gate definition and known gaps.

## Validation gates

- [ ] Critical invariants have negative tests.
- [ ] Constraints are tested by name/SQLSTATE, not just failure.
- [ ] Deletion and update behavior is tested.
- [ ] Transactions and rollbacks are tested.
- [ ] Concurrency is tested with independent connections.
- [ ] RLS is tested as the real application role.
- [ ] Migrations are tested from a previous schema with data.
- [ ] Fixtures are deterministic and isolated.
- [ ] CI uses the production PostgreSQL major version and extensions.
- [ ] Mock-only coverage is not presented as database validation.

## Anti-patterns

- Mocking the database for constraint or RLS tests.
- Testing only the happy path.
- Sharing mutable state between tests.
- Testing migrations only on an empty database.
- Using a superuser to test RLS.
- Asserting "an error occurred" without checking the constraint.
- Timing-based concurrency tests with arbitrary sleeps.
- Using production personal data in fixtures.
- Ignoring migration duration and lock behavior.

## Cross-references

- `postgresql-constraints-integrity` for constraint behavior.
- `postgresql-transactions-concurrency` for concurrency scenarios.
- `postgresql-multitenancy-architecture` for RLS and tenant isolation.
- `postgresql-migrations-schema-evolution` for migration testing.
- `postgresql-backup-disaster-recovery` for restore validation.

## References

- PostgreSQL regression tests: https://www.postgresql.org/docs/current/regress.html
- pgTAP: https://pgtap.org/
- Transaction isolation: https://www.postgresql.org/docs/current/transaction-iso.html
- Row security: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- Testcontainers for PostgreSQL: https://testcontainers.com/modules/postgresql/
