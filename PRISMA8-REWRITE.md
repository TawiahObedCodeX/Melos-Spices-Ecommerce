# Prisma 7 -> Prisma 8 rewrite cheat sheet (verified against this DB)

Client already exists: `import { db } from "@/lib/db";`
Models: `db.orm.public.<Model>` (PascalCase, schema `public`).
`tx` inside `db.transaction(async (tx) => ...)`: `tx.orm.public.<Model>`.

## Reads
- `findMany({ where, orderBy, skip, take, select, include })`
  -> `.where(...)` `.select('a','b')` `.include('rel', ...)` `.orderBy(...)` `.offset(skip)` `.limit(take)` `.all()`
- `findUnique({ where: { id } })` -> `.whereUnique({ id }).first()`
- `findUnique({ where: { uniqueField } })` -> `.where({ uniqueField }).first()`
- `findUnique({ where: { compound_a_b: { a, b } } })` -> `.where({ a, b }).first()`
- `findFirst({ where })` -> `.where(...).first()`
- `count({ where })` -> `.where(...).aggregate((a) => ({ count: a.count() }))` then `.count`
- `aggregate({ where, _sum, _avg, _min, _max, _count })`
  -> `.where(...).aggregate((a) => ({ sum: a.sum('field'), avg: a.avg('field'), min: a.min('field'), max: a.max('field'), count: a.count() }))`
  - `_count: { _all: true }` -> `a.count()`
- `groupBy({ by: ['field'], _count, orderBy })`
  -> `.groupBy('field').aggregate((a) => ({ n: a.count() }))`
  - having on a group key: `.having((h) => h.count().gte(n))`
  - order by aggregate alias is NOT supported -> sort in JS.

Result key for `_count` is the relation name now: `.include('products', (p) => p.count())` -> `row.products` (number).

## Select / include
- `select: { a: true, b: true }` -> `.select('a','b')`
- `include: { rel: true }` -> `.include('rel')`
- `include: { rel: { select: { a: true } } }` -> `.include('rel', (r) => r.select('a'))`
- `include: { rel: { where, orderBy, take, include } }` -> `.include('rel', (r) => r.where(...).orderBy(...).limit(...).include(...))`
- `include: { _count: { select: { rel: true } } }` -> `.include('rel', (r) => r.count())`
- `include: { _count: { select: { rel: { where } } } }` -> `.include('rel', (r) => r.where(...).count())`
- `select: { _count: { select: { rel: true } } }` -> same include style.

## Where / predicates
- equality: `.where({ field: value })` or `.where((m) => m.field.eq(value))`
- operators: `.eq .neq .lt .lte .gt .gte .in([...]) .isNull() .isNotNull() .like('%x%') .ilike('%x%')`
  (no `.contains`; case-insensitive contains => `.ilike('%' + term + '%')`, case-sensitive => `.like`)
- `OR`: `.where((m) => or(a, b))` — import `{ and, or, not }` from `@prisma/orm-postgres/orm-client`
- multiple `AND`: chain `.where(...)` or `and(...)`
- `not: null` -> `.isNotNull()` ; `not: value` -> `.neq(value)`
- to-one relation filter: `.where((m) => m.category.some((c) => c.slug.eq(x)))` (also `.some({ slug: x })`)
- to-many relation filter: `.where((m) => m.tags.some((t) => t.slug.eq(x)))`
- relation `none`/`every`: `.tags.none((t) => ...)`, `.tags.every((t) => ...)`
- date ranges: chain `.where((m) => m.createdAt.gte(start)).where((m) => m.createdAt.lte(end))`
- object shorthand supports scalar equality and `in`, e.g. `.where({ status: 'ACTIVE', deletedAt: null })`.

## Ordering
- `orderBy: { a: 'asc' }` -> `.orderBy((m) => m.a.asc())`
- `orderBy: [{ a: 'desc' }, { b: 'asc' }]` -> `.orderBy([(m) => m.a.desc(), (m) => m.b.asc()])`
- relation count: `orderBy: { rel: { _count: 'desc' } }` -> `.orderBy((m) => m.rel.count().desc())`
- null placement: `.asc({ nulls: 'last' })`.

## Writes
- `create({ data })` -> `.create({ ... })` ; returns row.
- nested relation create: `rel: { create: {...} }` -> `rel: (r) => r.create([{ ... }])` (single object accepted too; callback required).
- nested relation create many: `rel: { create: [..] }` -> `rel: (r) => r.create([ ... ])`.
- nested relation connect: `rel: { connect: { id } }` -> `rel: (r) => r.connect([{ id }])` (verify).
- `createMany` is NOT on the ORM collection. Use a loop of `.create(...)` inside the transaction, or `db.sql.public.<table>.insert(rows).build()` + `db.execute`.
- `update({ where: { id }, data })` -> `.whereUnique({ id }).update({ ... })` ; returns row or null.
- nested update create: `rel: { create: {...} }` -> `rel: (r) => r.create([{ ... }])`.
- `updateMany({ where, data })` -> `.where(...).updateAndCount({ ... })` (returns number) or `.updateAll({ ... })` (returns rows).
- **increment/decrement are NOT supported in object values.** For `{ increment: n }` / `{ decrement: n }`:
  use `.where(...).updateAll((m, { fns }) => ({ field: fns.raw`${m.field} + ${n}`.returns('pg/int4@1') }))`
  (`+ ${-n}` for decrement; codec `pg/int4@1` for Int columns).
- `upsert({ where, create, update })` -> `collection.upsert({ create, update, conflictOn: { uniqueField } })` ; returns row.
  `conflictOn` is a unique criterion (shorthand `{ email }` works) and defaults to the primary key when omitted.
  **Do not** chain `.where(...)` before upsert — the filter is ignored and the insert conflicts on the PK.
  `create` accepts **scalar columns only** (no nested relation callbacks); use find-first + `.create`/`.update` when relations are needed.
- `delete({ where: { id } })` -> `.whereUnique({ id }).delete()` ; returns row or null.
- `deleteMany({ where })` -> `.where(...).deleteAndCount()` (number) or `.deleteAll()` (rows).

## Transactions / raw
- `db.$transaction(async (tx) => ...)` -> `db.transaction(async (tx) => ...)` (same body; use `tx.orm`).
- `db.$transaction([p1, p2])` -> `db.transaction(async (tx) => { await p1(tx); await p2(tx); })`.
- `tx.$executeRaw\`SQL\`` -> `tx.execute(tx.raw.sql\`SQL\`.affectedCount().build())` -> `{ affectedRows }`.
  Compare `affectedRows === 0`.
- `db.$queryRaw\`SQL\`` -> `db.query(db.raw.sql\`SQL\`.returnsRow({ col: 'pg/int4@1' }).build())` (declare columns).

## Types / imports
- Remove `import { Prisma } from "@prisma/client"`.
- `Prisma.Decimal` / money -> import `{ type Money, decimal }` (or `Decimal` from `decimal.js`) from `@/lib/money`.
- Decimal DB fields read as branded **strings**; do money math with `decimal(value)`, pass strings to queries.
- `Prisma.InputJsonValue` -> `unknown` / `Record<string, unknown>`.
- `Prisma.XWhereInput`, `Prisma.XInclude`, `Prisma.XGetPayload` etc. -> use plain object literals and `satisfies`, or infer with `Awaited<ReturnType<...>>`; avoid `Prisma.*` types.
- Enum value lists: `db.nativeEnums.public.<Enum>.values`. Enum fields read/write as strings.
- `@db.Date`, `@db.Time`, `@db.Timetz` fields read as ISO strings (not Date).
