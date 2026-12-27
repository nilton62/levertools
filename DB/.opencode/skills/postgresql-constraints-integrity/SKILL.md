---
name: postgresql-constraints-integrity
description: Use when enforcing PostgreSQL business invariants with primary keys, foreign keys, unique, check, not-null, and exclusion constraints, including composite tenant-safe keys, deferrable constraints, and referential actions. Pairs with relational-data-modeling and postgresql-transactions-concurrency.
---

# PostgreSQL Constraints and Integrity

## Mission

Make invalid states hard or impossible at the database boundary. Application validation improves UX; database constraints protect the data from bugs, race conditions, imports, background jobs, and future services.

## Use this skill when

- Designing or reviewing keys, uniqueness, foreign keys, or nullability.
- Encoding a business invariant in the schema.
- Preventing duplicate or overlapping records.
- Choosing cascading behavior or deferrable constraints.
- Adding constraints to an existing table without a long lock.

Do not use this skill to model entities and relationships from scratch; load `relational-data-modeling` first.

## Required inputs

- Business invariants and the exact scope of each one (global, tenant, account, time range).
- Candidate keys and optional relationships.
- Write patterns that could violate the invariant concurrently.
- Existing invalid or duplicate data.
- Target PostgreSQL version from `SHOW server_version_num`.

## Workflow

1. **State the invariant in business language.** Example: "A workspace cannot have two active funnels with the same slug."
2. **Choose the weakest sufficient constraint.** `NOT NULL`, `CHECK`, `UNIQUE`, `FOREIGN KEY`, or `EXCLUSION`.
3. **Define scope.** Include tenant/workspace columns when uniqueness or references are tenant-scoped.
4. **Handle NULL semantics.** Decide whether NULLs are allowed and whether they should be equal for uniqueness.
5. **Choose referential actions.** Document `ON DELETE` and `ON UPDATE`.
6. **Check concurrency.** A constraint must hold under concurrent writes, not only sequential tests.
7. **Plan safe addition.** Validate existing data, add `NOT VALID` where supported, then validate with a controlled lock.
8. **Test negative cases.** Attempt duplicate, orphan, invalid, and overlapping writes.

## Constraint selection

| Constraint | Use for | Limits |
| --- | --- | --- |
| `NOT NULL` | Presence of a required fact | Cannot express conditional presence alone |
| `PRIMARY KEY` | Row identity | One per table; implies `NOT NULL` and unique |
| `UNIQUE` | Business identity or deduplication | Multiple NULLs are allowed by default |
| `FOREIGN KEY` | Referential integrity | Does not index the referencing side automatically |
| `CHECK` | Row-local boolean rules | No subqueries, no other rows, no volatile functions |
| `EXCLUSION` | Non-overlap or equality across ranges/values | Requires an appropriate operator class and index |

## Unique constraints and NULLs

- `UNIQUE (email)` allows multiple rows where `email IS NULL`; this is often desirable but must be intentional.
- `UNIQUE NULLS NOT DISTINCT (email)` treats NULLs as equal (available in PostgreSQL 15+; verify target).
- A partial unique index enforces uniqueness only for a subset:

```sql
CREATE UNIQUE INDEX funnels_workspace_slug_active_uq
  ON funnels (workspace_id, slug)
  WHERE deleted_at IS NULL;
```

- Prefer a unique constraint when it is a business rule; use a unique index when you need a predicate or expression.
- Include tenant columns in tenant-scoped unique rules, for example `UNIQUE (workspace_id, external_id)`.
- Case-insensitive identity usually needs `lower(email)` or `citext`; a plain unique constraint is not case-insensitive.

## Foreign keys and referential actions

- PostgreSQL does not automatically index the referencing columns. Add an index when parent deletes/updates or joins need it.
- `ON DELETE RESTRICT` is immediate; `NO ACTION` is checked at the end of the statement and can be deferred. Both block orphan creation.
- `CASCADE` is appropriate only when the child is owned by the parent and has no independent lifecycle.
- `SET NULL` requires the column to be nullable and the relationship to be genuinely optional.
- `SET DEFAULT` requires a valid default parent; it is easy to create surprising reassignment.
- Foreign-key checks take row locks on referenced rows; high-concurrency deletes need a lock plan.
- Composite foreign keys are a strong tenant-isolation tool: `(workspace_id, user_id) REFERENCES memberships (workspace_id, user_id)`.

## CHECK constraints

- A `CHECK` must be deterministic and row-local. It cannot reference another table; do not use volatile functions or depend on the current user in a way that changes semantics.
- Adding a `CHECK` validates existing rows and can be expensive; add it as `NOT VALID` to stage it, then `VALIDATE CONSTRAINT` after cleaning data.
- A `CHECK` that references another row's state is a trigger or application-transaction concern, not a `CHECK`.
- Use named constraints so violations are identifiable and migrations can target them.
- For conditional rules, combine `CHECK` with `NOT NULL`:
  - `CHECK (status <> 'published' OR published_at IS NOT NULL)`
  - `CHECK (started_at IS NULL OR ended_at IS NULL OR ended_at >= started_at)`

## Exclusion constraints

Use an exclusion constraint for non-overlapping ranges or equality combinations. Range types and `btree_gist` are commonly required:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE reservations
  ADD CONSTRAINT reservations_no_overlap
  EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  );
```

- Exclusion constraints are enforced with an index; they are powerful but have operator-class and extension requirements.
- Verify the range bounds are correct for the business (`'[)'` is common for half-open intervals).
- Test boundary cases: touching intervals, zero-length intervals, and NULLs.

## Deferrable constraints

- Use `DEFERRABLE INITIALLY IMMEDIATE` when a transaction must temporarily violate a constraint and fix it before commit.
- Use `INITIALLY DEFERRED` only when the business transaction genuinely needs deferred checking; it makes violations appear at commit and complicates error handling.
- Deferred foreign keys can help reorder rows during imports, but they are not a substitute for correct ordering.
- Do not make every constraint deferrable by default.

## Safe addition to existing tables

- Validate existing data before adding a constraint; constraints fail if any row violates them.
- For large tables, add `CHECK ... NOT VALID` or `FOREIGN KEY ... NOT VALID` where supported, then run `VALIDATE CONSTRAINT` in a controlled window.
- `VALIDATE CONSTRAINT` takes a weaker lock than validating during `ADD CONSTRAINT`, but still requires planning.
- Adding a `UNIQUE` constraint builds an index and can lock; consider `CREATE UNIQUE INDEX CONCURRENTLY` followed by `ALTER TABLE ... ADD CONSTRAINT ... USING INDEX` where appropriate.
- Adding `NOT NULL` may require a table scan; use a validated `CHECK (col IS NOT NULL)` then `SET NOT NULL` in appropriate versions, and verify the lock behavior.

## Deliverables

- Invariant list with constraint mapping.
- Named DDL for each constraint.
- Referential-action matrix.
- Safe-addition plan for existing data.
- Negative tests for each invariant.

## Validation gates

- [ ] Every critical invariant has a database constraint or a documented reason it cannot.
- [ ] Constraint scope includes tenant/workspace where required.
- [ ] NULL semantics are intentional.
- [ ] Foreign-key actions are deliberate and indexed where needed.
- [ ] `CHECK` constraints are row-local and deterministic.
- [ ] Overlap/duplicate risks use unique or exclusion constraints.
- [ ] Existing data was validated before enforcement.
- [ ] Constraint addition is lock-safe for the table size.
- [ ] Negative tests prove each constraint rejects invalid data.

## Anti-patterns

- Relying only on frontend or ORM validation for invariants.
- Unique constraints that ignore tenant scope.
- `ON DELETE CASCADE` everywhere.
- `CHECK` constraints with subqueries or cross-row assumptions.
- Forgetting the referencing-side index.
- Assuming multiple NULLs are duplicates.
- Adding constraints to large tables without a validation plan.
- Unnamed constraints that are hard to diagnose.

## Cross-references

- `relational-data-modeling` for keys, relationships, and referential actions.
- `database-normalization-design` for dependency and duplication rules.
- `postgresql-transactions-concurrency` for concurrent invariant enforcement.
- `postgresql-multitenancy-architecture` for tenant-safe composite keys and RLS.
- `postgresql-migrations-schema-evolution` for lock-safe constraint changes.
- `postgresql-testing-schema-validation` for negative and concurrency tests.

## References

- PostgreSQL constraints: https://www.postgresql.org/docs/current/ddl-constraints.html
- CREATE TABLE: https://www.postgresql.org/docs/current/sql-createtable.html
- ALTER TABLE: https://www.postgresql.org/docs/current/sql-altertable.html
- Exclusion constraints: https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-EXCLUSION
