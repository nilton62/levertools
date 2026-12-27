---
name: relational-data-modeling
description: Use when identifying entities, relationships, cardinality, keys, junction tables, and referential actions for a PostgreSQL schema, or when producing an ERD before implementation. Pairs with database-normalization-design and postgresql-constraints-integrity.
---

# Relational Data Modeling

## Mission

Model the business as explicit entities and relationships. Every table must represent a coherent entity or relationship, every relationship must have a purpose, and every foreign key must have deliberate delete and update behavior.

## Use this skill when

- Translating requirements into an ERD or schema.
- Choosing primary keys, foreign keys, or junction tables.
- Resolving ambiguous many-to-many or one-to-one relationships.
- Reviewing referential actions and orphan risk.
- Adding a new entity to an existing domain.

Do not use this skill to choose indexes or tune queries; use `postgresql-indexing-strategy` and `postgresql-query-optimization` after the model is sound.

## Required inputs

- Entity list with definitions and business rules.
- Relationships and cardinality, including whether a relationship is optional.
- Ownership: which entity controls the lifecycle of the other.
- Expected query paths and volume for each relationship.
- Deletion and retention policy for each entity.

For complex structures, require an ERD (Mermaid is acceptable) before writing DDL.

## Workflow

1. **Identify entities.** A noun is not automatically an entity. It must have identity, lifecycle, and rules.
2. **Identify attributes.** Separate stable attributes from derived, historical, or flexible data.
3. **Identify relationships.** State cardinality and optionality in both directions.
4. **Choose keys.** Prefer a stable surrogate primary key; add natural/composite uniqueness where the business requires it.
5. **Model junction tables.** A many-to-many relationship with attributes is an entity, not a hidden column.
6. **Choose referential actions.** Decide `ON DELETE` and `ON UPDATE` per foreign key from business meaning.
7. **Check ownership and orphans.** Confirm that every dependent row has a valid parent and a defined fate when the parent is removed.
8. **Draw the ERD.** Include keys, cardinality, optionality, and ownership.
9. **Review before DDL.** Run the validation gates below.

## Relationship patterns

### One-to-many

- The many side holds the foreign key.
- Index the foreign-key column when deletes, joins, or parent lookups need it; PostgreSQL does not create it automatically.
- Use `ON DELETE RESTRICT` or `NO ACTION` for business-critical parents, `CASCADE` only when the child has no independent meaning.

### Many-to-many

- Use a junction table with its own primary key or a composite primary key.
- Add a unique constraint on the pair (`UNIQUE (left_id, right_id)`) to prevent duplicates.
- Attributes of the relationship belong in the junction table, not on either entity.
- Include tenant/workspace columns in the junction table when the relationship is tenant-scoped.

### One-to-one

- Use a shared primary key (`profile.user_id PRIMARY KEY REFERENCES users(id)`) or a separate key with a `UNIQUE` foreign key.
- Make the optional side explicit with nullability, not with a missing row convention that is undocumented.
- Do not use one-to-one to hide large optional groups; consider a separate lifecycle entity.

### Hierarchies

- Prefer an adjacency list (`parent_id`) for simple trees.
- For deep or frequently traversed trees, evaluate `ltree`, recursive CTEs, or a closure table; document the maintenance cost.
- Prevent cycles with application logic, triggers, or a constrained path representation.

### Polymorphic references

- Avoid a generic `entity_type`/`entity_id` pair when integrity matters; PostgreSQL cannot enforce a foreign key to multiple tables.
- Prefer separate nullable foreign keys with a `CHECK` constraint that exactly one is set, or separate link tables per target.
- If a polymorphic link is unavoidable, document the integrity gap and add validation jobs.

## Keys and identity

- Use `GENERATED ALWAYS AS IDENTITY` for integer surrogate keys unless a portable sequence strategy is required.
- Use `uuid` when distributed generation, non-enumerable public identifiers, or mergeability justify the index and storage cost. See `postgresql-data-types-standards`.
- Do not use natural keys that can change (email, username, slug) as primary keys. Keep them as unique attributes.
- For tenant-scoped entities, consider `UNIQUE (tenant_id, id)` and composite foreign keys to prevent cross-tenant references. See `postgresql-multitenancy-architecture`.
- Primary keys are `NOT NULL` by definition; do not add redundant nullability rules.

## Referential actions

| Action | Use when |
| --- | --- |
| `RESTRICT` / `NO ACTION` | The parent must not disappear while children exist; usually the safest default. |
| `CASCADE` | The child is owned by the parent and has no independent lifecycle. |
| `SET NULL` | The relationship is optional and the child remains meaningful without the parent. |
| `SET DEFAULT` | A documented default parent exists; rare and easy to misuse. |

- `NO ACTION` is checked at the end of the statement (and can be deferred); `RESTRICT` is immediate. Choose deliberately.
- Avoid broad cascades that can erase audit, billing, or history data.
- Soft delete does not remove the row, so foreign keys still resolve. Design unique indexes as partial indexes on active rows when needed.
- Cascading deletes take locks and can be expensive; plan them for large child tables.

## ERD example

```mermaid
erDiagram
  WORKSPACES ||--o{ FUNNELS : owns
  FUNNELS ||--o{ FUNNEL_STEPS : contains
  FUNNELS ||--o{ LEADS : captures
  FUNNEL_STEPS ||--o{ LEADS : receives
  WORKSPACES ||--o{ MEMBERSHIPS : has
  USERS ||--o{ MEMBERSHIPS : joins
```

## Deliverables

- Entity definitions with identity and lifecycle.
- ERD with cardinality and optionality.
- Foreign-key matrix with `ON DELETE` and `ON UPDATE`.
- Junction tables and their uniqueness rules.
- Open questions and assumptions.

## Validation gates

- [ ] Every table represents one entity or relationship.
- [ ] Every relationship has stated cardinality and optionality.
- [ ] Every foreign key has a deliberate delete and update action.
- [ ] No orphan-producing path is left undefined.
- [ ] Many-to-many relationships have junction tables with uniqueness.
- [ ] Natural keys are not used as mutable primary keys.
- [ ] Tenant-scoped relationships cannot cross tenant boundaries.
- [ ] An ERD exists for complex structures.
- [ ] Foreign-key columns needed for joins/deletes have an indexing decision.

## Anti-patterns

- Tables with no clear identity or lifecycle.
- Storing a many-to-many relationship as a comma-separated column or JSON array.
- Using `ON DELETE CASCADE` everywhere without ownership analysis.
- Polymorphic foreign keys with no integrity plan.
- Duplicating the same business fact in multiple tables without a synchronization owner.
- Using email, username, or slug as a mutable primary key.

## Cross-references

- `postgresql-database-architecture` for domain boundaries and ownership.
- `database-normalization-design` for dependency analysis.
- `postgresql-constraints-integrity` for constraint implementation.
- `postgresql-data-types-standards` for key and column types.
- `postgresql-multitenancy-architecture` for tenant-safe composite keys.
- `postgresql-indexing-strategy` for foreign-key indexes.

## References

- PostgreSQL constraints: https://www.postgresql.org/docs/current/ddl-constraints.html
- PostgreSQL foreign keys: https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK
- PostgreSQL identifiers: https://www.postgresql.org/docs/current/sql-syntax-lexical.html
