# SmartAttend

A full-stack role-based school management system for admins, teachers, and students — featuring gradebooks, messaging, announcements, assignments, and attendance tracking.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied at /api)
- `pnpm --filter @workspace/smart-attend run dev` — run the frontend (Vite/React)
- `pnpm --filter @workspace/scripts run seed` — re-seed the database with demo data
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET`

## Demo Accounts (all use password: `password`)

| Role | Login |
|------|-------|
| Admin | admin@smartattend.edu |
| Teacher 1 (Math) | teacher1@school.edu |
| Teacher 2 (English) | teacher2@school.edu |
| Teacher 3 (Science) | teacher3@school.edu |
| Teacher 4 (History) | teacher4@school.edu |
| Students | STU001 – STU012 (e.g. STU001 = Emma Brown) |

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5, port 8080 (proxied at `/api`)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod v3 (`zod` package — NOT `zod/v4` in api-server routes)
- Frontend: React + Vite, TanStack Query, Wouter routing, Tailwind
- Auth: token-based (Bearer), SHA256+salt password hashing
- Build: esbuild (ESM bundle)

## Where things live

- `artifacts/api-server/src/routes/` — all API routes
- `artifacts/api-server/src/lib/auth.ts` — session/token management, hashPassword
- `artifacts/smart-attend/src/pages/` — all frontend pages, split by role
- `artifacts/smart-attend/src/lib/apiFetch.ts` — API utility (used by all new pages)
- `artifacts/smart-attend/src/contexts/auth.tsx` — auth context with identifier login
- `lib/db/src/schema/` — Drizzle ORM table definitions
- `scripts/src/seed.ts` — demo data seed script

## Architecture decisions

- Auth uses identifier-based login (email OR studentId) — both accepted at `/api/auth/login`
- New pages bypass generated API hooks and use `apiFetch` directly for simplicity
- Password hash: `sha256(password + "smartattend_salt")` — simple, consistent
- The classes route already filters by role (teacher sees only their classes, student only enrolled) — no need for `?mine=true`
- Zod imported as `"zod"` not `"zod/v4"` in api-server routes (esbuild can't resolve the subpath)

## Product

- **Admin**: manage all users (add/delete), view all classes, post announcements, send messages
- **Teacher**: gradebook, analytics, assignment management + grading, attendance, excuse notes, messages, announcements
- **Student**: view grades, submit assignments (with file upload), attendance, excuse notes, messages, announcements, AI tutor

## Gotchas

- NEVER import `zod/v4` in api-server routes — esbuild can't resolve it. Use `import { z } from "zod"` and add `zod: "catalog:"` to api-server package.json
- After schema changes: run `pnpm --filter @workspace/db run push` then re-seed
- The `sql` template for `ANY()` arrays doesn't work in Drizzle — use `inArray()` from drizzle-orm instead
- `setLocation()` from wouter must NOT be called directly during render — wrap in `useEffect`
