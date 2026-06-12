# FleetStack

Fleet rental operations platform for vehicle operators (Phase 0 + Phase 1 MVP of the build plan in `BUILD_PLAN.md`).

An **Operator** (e.g. "Westside Auto Rentals") manages a fleet and rents cars to **Drivers** (renters, the paying customers). FleetStack is the platform in the middle. Drivers never receive payouts; the only money that flows back to a driver is a refund or a security-deposit release. That rule is enforced in code (`src/lib/money.ts`) and by tests.

## Quick start

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate deploy   # applies prisma/migrations to the SQLite dev DB
npm run db:seed             # demo org, vehicles, drivers, rentals, payments
npm run dev
```

Open http://localhost:3000 and sign in as one of the seeded users (email only, dev auth):

| Email                  | Role                                              |
| ---------------------- | ------------------------------------------------- |
| `avery@westside.demo`  | owner (also owns a second org, for org switching) |
| `morgan@westside.demo` | admin (fleet manager)                             |
| `riley@westside.demo`  | member                                            |

## What's implemented

**Phase 0 — Foundations.** Next.js (App Router) + TypeScript strict + Tailwind; CI workflow (lint, format, typecheck, tests, migrate, build); Prisma schema with full org scoping; cookie-session auth behind an adapter (swap to Clerk/Auth0 via `AUTH_ADAPTER`); roles `owner`/`admin`/`member` enforced by `requireOrg(minRole)` on every page and server action; app shell with role-gated nav and org switcher; design-system primitives with a gallery at `/design`; append-only audit log.

**Phase 1 — Core MVP.** Org settings, team invites, and roles; vehicles list/detail/CRUD with status filters; 4-step vehicle onboarding wizard (VIN check-digit validation + NHTSA vPIC decode with offline fallback, photo and registration uploads, safety checklist); drivers directory and detail (clearly renters, no payout fields anywhere); identity verification flow with consent capture and a camera-only liveness selfie step (mock vendor adapter; only pass/fail + vendor ref stored, never biometric images); insurance policy records with carrier verification behind an adapter (mock now, Canopy Connect in Phase 2); inspections and work orders; **the assignment guard** — rentals are hard-blocked unless the driver's identity is verified AND the vehicle has verified insurance covering the period, with reasons surfaced; live dashboard (KPIs, needs-attention, recent activity); payments ledger labeled by counterparty; seed data for a believable demo.

## Architecture notes

- **Vendor adapters.** Identity (`src/lib/adapters/identity.ts`), insurance (`src/lib/adapters/insurance.ts`), auth, and storage are interfaces with working mock implementations, selected via env vars. Phase 2 drops in Stripe Identity/Persona, Canopy Connect, and Stripe Connect behind the same interfaces.
- **Money model.** `src/lib/money.ts` is the single source of truth. `assertLegalPayment` rejects any payout/transfer directed at a driver; `src/server/payments.ts` is the only Payment write path. See `src/lib/money.test.ts`.
- **Assignment guard.** Pure function in `src/lib/guard.ts`, unit-tested, called only by `createRentalAction`.
- **Database.** SQLite via the libsql driver adapter for dev (Prisma 6 `engineType = "client"`: no native engine binaries). For production Postgres: change the datasource provider in `prisma/schema.prisma`, point `DATABASE_URL` at Supabase/Neon, and use `@prisma/adapter-pg`.
- **Uploads.** Local disk (`public/uploads/`) behind a storage helper; swap to S3 for production.
- **Tenancy.** Every business table carries `orgId`; every query filters by the active org from `requireOrg`. Cross-org access is also blocked at unique-constraint level (e.g. VIN unique per org).

## Tests

```bash
npm test          # VIN check digit, money-model invariants, assignment guard, RBAC
npm run typecheck
npm run lint
```

## Phase 2 pointers

Start with task 2.1 (Stripe Connect onboarding) in `BUILD_PLAN.md`. The ledger, payment types, and counterparty labeling are already shaped for it; webhooks land in `src/app/api/webhooks/stripe/route.ts` (task 2.6).
