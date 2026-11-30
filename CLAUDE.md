# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

BillBook is an expense-splitting app (groups, expenses split into shares, settlements, per-user balances).

- `backend/` — Express 5 + Prisma 7 + PostgreSQL 18, TypeScript 6, ESM.
- `frontend/` — Vite + React 19 + React Router + TanStack Query + Redux Toolkit (auth state) + react-hook-form.

## Common Commands

```bash
npm install                             # from repo root: installs all workspaces
cd backend && npm run dev               # start backend
cd frontend && npm run dev              # start frontend
cd backend && npx prisma migrate dev    # run migrations
cd backend && npx prisma db seed        # seed database
npm test                                # Vitest, in either directory
docker compose up --build               # full stack
```

## Testing

Unit tests: *.test.ts next to source files
Integration tests: *.test.ts in a separate tests/ folder. Backend integration tests run against `testdb` (from `backend/.env.test`) and need the PostgreSQL container running.

## Architecture

- Monorepo (npm workspaces): backend/ (Node.js) + frontend/ (React app) + shared/ (zod request schemas, enums mirrored from Prisma). One lockfile at the root.
- `@billbook/shared` ships TypeScript source, no build step: Vite compiles it for the frontend, Node 26 strips types at runtime for the backend. Inside shared, import siblings via the package name (`@billbook/shared/enums`), not relative `.ts` paths.
- The API contract (shared) owns the enums the API exposes (`Currency`, `Role`); `backend/src/enums.test.ts` fails if they drift from Prisma.
- Docker builds use the repo root as context (`docker build -f backend/Dockerfile .`).
- Docker multi-stage builds

## Code Conventions

- IMPORTANT: Always use curly braces for single-line if/for/else
- IMPORTANT: Use early return pattern
- Prisma error codes mapped to HTTP responses
- No default exports except for React components and Express Routers

### Prisma 7 specifics

This is Prisma 7, which differs from older versions most documentation describes: the datasource URL lives in `prisma7.config.ts` (not `schema.prisma`), the client is created with the `@prisma/adapter-pg` driver adapter, and the client is generated into `src/generated/prisma/` (gitignored) rather than `node_modules`. Import types and enums from `../generated/prisma/client.js` / `enums.js`. Prisma reference docs are vendored under `backend/.agents/skills/prisma-*` — consult those rather than relying on memory of older Prisma APIs.

### Soft delete (User only)

`src/extentions/softDelete.ts` is a Prisma client extension that:

- adds `prisma.user.softDelete()` / `softDeleteMany()`, which set `deletedAt` and null out `email` and `username`;
- rewrites every `user` query (except create/delete variants) to add `deletedAt: null`, unless the caller's `where` already specifies `deletedAt` — passing an explicit `deletedAt` filter is how you opt out.

The filter applies to queries on the `user` model only, not to users reached through relations (e.g. `group.members`). The database enforces the pairing with CHECK constraints (`email`/`username` are null exactly when `deletedAt` is set); these were hand-written in the `add_soft_delete` migration SQL and are not visible in `schema.prisma`.

The client in `src/db.ts` globally omits `user.password` and `user.deletedAt`. Opt back in per query with `omit: { password: false }` (only login needs it). To list every user, deleted ones included, pass `where: { deletedAt: {} }`: an empty filter opts out of the soft-delete rewrite and matches all rows.

### Auth and validation

- `authenticate` verifies the JWT access token and sets `req.user` (`{ id, role }`); `authorize("ADMIN")` returns 403 for any other role. Admin endpoints live in `src/routes/adminRoutes.ts` under `/api/admin`, guarded once with `router.use(authenticate, authorize("ADMIN"))`.
- Request bodies are validated with `validate(schema)` using the zod schemas in `shared/`; route params are parsed with the schemas in `@billbook/shared/params`. The frontend forms use the same schemas.
- `PrismaClientValidationError` maps to 500: since bodies are validated first, reaching Prisma with bad input is a server bug.
- Frontend: `ProtectedRoutes` requires sign-in and `AdminRoutes` (nested inside it) requires the `ADMIN` role. Both are UX only; the backend enforces access.
