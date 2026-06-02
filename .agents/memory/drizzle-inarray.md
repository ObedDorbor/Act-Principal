---
name: Drizzle inArray vs sql ANY
description: Use inArray() not sql template for filtering by array values in Drizzle ORM
---

Use `inArray(column, arrayOfValues)` from `drizzle-orm` — NOT `sql\`${column} = ANY(${array})\`` for filtering by a list of values.

**Why:** The sql template approach generates broken SQL like `WHERE col = ANY(($1, $2, $3))` which PostgreSQL rejects. The `inArray()` helper generates correct `WHERE col IN ($1, $2, $3)` SQL.

**How to apply:** 
```ts
import { inArray } from "drizzle-orm";
// Correct:
conditions.push(inArray(table.classId, classIds));
// Wrong:
conditions.push(sql`${table.classId} = ANY(${classIds})`);
```
