---
name: postgresql-data-types-standards
description: Use when choosing or reviewing PostgreSQL column types for identifiers, money, timestamps, text, JSONB, enums, arrays, binary data, or generated values. Every column must have a justified type, precision, and nullability. Pairs with postgresql-jsonb-data-design and postgresql-constraints-integrity.
---

# PostgreSQL Data Types and Standards

## Mission

Choose types from business semantics, precision, range, storage, indexing, and query behavior. Never choose a type because it is the default in a tutorial or because "it fits today."

## Use this skill when

- Creating or reviewing a table schema.
- Choosing between integer and UUID keys.
- Representing money, quantities, timestamps, durations, or intervals.
- Deciding between `text`, `varchar`, `jsonb`, arrays, enums, or lookup tables.
- Adding defaults, identity columns, or generated columns.

For flexible document structure, also load `postgresql-jsonb-data-design`. For invariants across columns or tables, load `postgresql-constraints-integrity`.

## Required inputs

- Business meaning and valid range for each column.
- Whether the value is an instant, a local date, a duration, or a calendar rule.
- Precision and rounding requirements.
- Whether the value is mutable, derived, or historical.
- Expected query, index, and sort patterns.
- Target PostgreSQL version from `SHOW server_version_num`.

## Workflow

1. **Classify the value.** Identifier, quantity, money, instant, date, duration, text, boolean, binary, structured document, or enumeration.
2. **Choose the semantic type.** Prefer the type that models the domain directly; avoid stringly-typed data.
3. **Set precision and scale.** Never leave exact numeric semantics implicit.
4. **Decide nullability.** NULL must have one documented meaning.
5. **Choose defaults.** Defaults must be valid business values, not hidden magic.
6. **Check index and storage impact.** Wide keys, large JSONB documents, and long text affect index size and TOAST behavior.
7. **Check version support.** Do not use a feature newer than the target server.
8. **Document non-obvious choices.** Add a comment or schema note for money, identifiers, and time semantics.

## Type decision table

| Need | Preferred | Avoid or qualify |
| --- | --- | --- |
| Surrogate integer key | `bigint GENERATED ALWAYS AS IDENTITY` | `serial`/`bigserial` for new schemas; `int` when growth may exceed 2.1B |
| Distributed/public identifier | `uuid` with a time-ordered generation strategy where available | Random UUID v4 everywhere when index locality matters |
| Exact money | `numeric(p,s)` plus a currency code column | `real`, `double precision`, `money` |
| Counters and quantities | `integer` or `bigint` with `CHECK` bounds | Unbounded signed values without business rules |
| Short business code | `text` with `CHECK` or lookup table | Arbitrary `varchar(n)` that encodes presentation constraints |
| Free text | `text` | `varchar(255)` by habit |
| Fixed-length code | `char(n)` only for truly fixed codes | `char(n)` for names or variable codes; it pads with spaces |
| Boolean | `boolean` | `char(1)` or integer flags |
| Real-world instant | `timestamptz` | `timestamp` without time zone for instants |
| Calendar date | `date` | `timestamptz` for birthdays or business dates |
| Duration | `interval` or an integer count with a documented unit | Ambiguous integers without units |
| Flexible document | `jsonb` | `json` unless exact textual preservation matters |
| Stable small enumeration | Lookup table or `text` + `CHECK` | Native enum when values change often |
| Set of scalar values | Array only when set semantics and indexing fit | Arrays as a substitute for child rows |
| Binary payload | `bytea` or external object storage | Large `bytea` in hot rows without TOAST awareness |
| Network value | `inet`, `cidr`, `macaddr` | Text with no validation |

## Money and exact arithmetic

- Use `numeric(precision, scale)` for exact monetary values. Example: `numeric(19,4)` for amounts with four decimal places.
- Store the currency code (`char(3)` or a lookup table) beside the amount; never assume one currency.
- Define rounding rules explicitly (half-up, half-even, per-line vs per-invoice).
- Floating-point types are for measurements, not money. They cannot represent most decimal fractions exactly.
- An alternative is integer minor units (`bigint` cents) with a documented currency exponent. Choose one representation and enforce it everywhere.

## Casts and comparisons

- Avoid implicit casts that change operator semantics or disable indexes, especially `varchar` vs `text`, `timestamp` vs `timestamptz`, and numeric vs floating point.
- Make casts explicit and verify the resulting operator and index behavior with `EXPLAIN`.
- Compare values of the same semantic type; do not compare a date to a timestamp string and rely on session time zone rules.
- Do not store numeric values as text to avoid choosing a precision.

## Time and timezone rules

- `timestamptz` stores an instant in UTC and renders it in the session time zone. It does not store the user's original zone.
- Use `timestamptz` for `created_at`, `updated_at`, `expires_at`, and business events.
- Use `date` for calendar dates where time zone is not meaningful (birth date, billing day).
- Store the IANA time zone name (`Europe/Madrid`) when a future event must follow local rules; do not store only an offset.
- Use `interval` for durations; do not encode "30 days" as an integer without a unit.
- `now()` is transaction start time; `clock_timestamp()` is the wall clock. Use deliberately.
- Set `TimeZone` explicitly in sessions that format timestamps; do not rely on server defaults.

## Text, identifiers, and enums

- `text` and `varchar(n)` have similar storage; `varchar(n)` adds a length check. Use it only for a real business limit.
- Prefer `text` plus `CHECK (char_length(...))` when the rule may change without a type change.
- Avoid `char(n)` except for fixed-width codes; trailing spaces cause comparison surprises.
- Consider `citext` or a `lower(email)` unique index for case-insensitive identity. Do not rely on application lowercasing alone.
- Native enums are compact and ordered, but adding values is easy while removing, renaming, or reordering values is operationally expensive. Prefer a lookup table or `text` + `CHECK` when the set is likely to evolve.
- If using an enum, store the enum type in a owned schema and plan migrations for value changes.

## JSONB, arrays, and generated values

- Use `jsonb` for genuinely variable metadata, not for stable attributes that need constraints, joins, or frequent updates. See `postgresql-jsonb-data-design`.
- Use arrays for small sets queried as a set; use child tables when elements have identity, attributes, or independent lifecycle.
- `GENERATED ALWAYS AS (...) STORED` is useful for deterministic derived columns (available in supported versions; verify target).
- Identity columns are preferred over sequences for surrogate keys; use `GENERATED BY DEFAULT` only when imports must supply IDs.
- Domains can centralize a reused `CHECK` and type, but they complicate migrations and tooling; use sparingly.

## Nullability and defaults

- Make a column `NOT NULL` unless "unknown" or "not applicable" is a real, documented state.
- A nullable column needs a documented meaning of NULL; do not use NULL for empty string, zero, false, or "not loaded" interchangeably.
- Defaults must be valid business values. `DEFAULT now()` is not a substitute for an explicit event time if the event can arrive late.
- Avoid mutable defaults such as `DEFAULT 'pending'` if the state machine can start in multiple states; require the writer to choose.
- Add `CHECK` constraints for ranges, positivity, and allowed states. See `postgresql-constraints-integrity`.

## Deliverables

- Column-by-column type and nullability decisions.
- Precision/scale and rounding rules for numeric values.
- Time semantics for every date/timestamp column.
- Identifier strategy and generation method.
- Notes for non-obvious choices.
- Version checks for any feature-dependent type or expression.

## Validation gates

- [ ] No floating-point type is used for exact money.
- [ ] Every monetary amount has a currency and rounding rule.
- [ ] Every timestamp has a documented instant/local/date meaning.
- [ ] Identifiers use a deliberate integer or UUID strategy.
- [ ] `varchar(n)` lengths are business rules, not arbitrary.
- [ ] JSONB is not replacing stable relational attributes.
- [ ] Arrays are not hiding child entities.
- [ ] Enums have an evolution plan.
- [ ] Nullability and defaults are intentional.
- [ ] The target PostgreSQL version supports every chosen feature.

## Anti-patterns

- `double precision` for prices or balances.
- `timestamp` without time zone for events.
- `varchar(255)` for every string.
- `serial` in new schemas.
- UUID primary keys with no consideration of index locality or generation order.
- Storing booleans as `'Y'`/`'N'` or `0`/`1`.
- JSONB for columns that are queried, joined, or constrained relationally.
- Enum types that change every sprint.
- Nullable columns with no documented meaning.

## Cross-references

- `postgresql-jsonb-data-design` for JSONB structure, indexing, and validation.
- `postgresql-constraints-integrity` for `CHECK`, `NOT NULL`, and uniqueness.
- `postgresql-indexing-strategy` for type and operator-class implications.
- `postgresql-database-architecture` for domain-level standards.
- `relational-data-modeling` for key selection.

## References

- PostgreSQL data types: https://www.postgresql.org/docs/current/datatype.html
- Numeric types: https://www.postgresql.org/docs/current/datatype-numeric.html
- Date/time types: https://www.postgresql.org/docs/current/datatype-datetime.html
- JSON types: https://www.postgresql.org/docs/current/datatype-json.html
- Identity columns: https://www.postgresql.org/docs/current/ddl-identity-columns.html
