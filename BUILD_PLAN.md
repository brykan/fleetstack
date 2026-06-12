# FleetStack — Build Plan

A phased, task-by-task plan for building the fleet rental operations platform. Each task is sized for roughly one focused session. Hand a task block over as the spec, hold it to the Definition of Done, and respect the listed dependencies.

Status legend: [x] built in this repo · [~] built against a mock adapter (real vendor wiring pending) · [ ] not started.

## Roles and terms (read this first)

- **Operator (a.k.a. host):** the business or person that rents cars out. FleetStack's paying customer; receives payouts. Demo operator: "Westside Auto Rentals."
- **Fleet manager:** an admin user inside an Operator organization.
- **Driver (a.k.a. renter):** the person who books and drives a rental car. Pays money in, never receives a payout. The only money back to a driver is a refund or a security-deposit release.
- **Platform:** FleetStack itself; sits in the middle of the money flow.

## Money model (canonical)

- Money in: a Driver pays the rental charge plus a refundable deposit, collected via Stripe.
- Platform fee: FleetStack retains an application fee on each rental.
- Money out: FleetStack pays the remainder to the Operator's connected bank account. Refunds and deposit releases go back to the Driver.
- Stripe Connect mapping: Operators are connected accounts (payouts + KYC). Drivers are customers. FleetStack is the platform taking an application fee.
- **Never create a payout, transfer, or earnings balance directed at a Driver.** A Driver's only outbound transaction type is `refund` or `deposit_release`. (Enforced: `src/lib/money.ts` + tests.)

## Conventions and stack

Next.js (App Router) + React + TypeScript + Tailwind. Next API routes / server actions. Managed Postgres (Supabase/Neon) with Prisma and versioned migrations (dev runs SQLite via the libsql adapter). Auth: Clerk or Auth0 with org multi-tenancy (dev: mock adapter). Payments: Stripe + Stripe Connect. Identity: Stripe Identity or Persona (camera + liveness). Insurance: Canopy Connect. VIN: NHTSA vPIC. Hosting: Vercel; S3-compatible object storage.

### Definition of Done (every task)

1. Code typed, linted, formatted. 2. Unit tests for logic; e2e for user-facing flows. 3. Migration + seed where schema changed. 4. Role-based access on every new route/action. 5. No secrets in code. 6. Merged only after green CI + reviewed preview deploy.

## Phase 0 — Foundations

- [x] **0.1 Repo and tooling** — Next.js + strict TS + Tailwind + ESLint/Prettier + CI (`.github/workflows/ci.yml`).
- [ ] **0.2 Hosting and environments** — Vercel previews per PR, production on main. (Needs your Vercel account.)
- [x] **0.3 Database and ORM** — Prisma + migrations + seed. Dev on SQLite; provider swap documented in README.
- [~] **0.4 Auth and multi-tenancy** — Organization/User/roles, org switching, `requireOrg` guard. Mock auth adapter; swap to Clerk/Auth0.
- [x] **0.5 Core data model** — Organization, User, Vehicle, Driver, Policy, Inspection, Rental, Payment, VerificationEvent; all org-scoped.
- [x] **0.6 App shell and navigation** — sidebar/topbar, role-gated nav, org switcher, all sections.
- [x] **0.7 Design system** — tokens + table/card/metric/modal/form/status-pill/wizard primitives; gallery at `/design`.
- [~] **0.8 Observability and audit log** — append-only `AuditLog` for sensitive actions. Error tracking (Sentry) pending.

## Phase 1 — Core MVP

- [x] **1.1 Organization onboarding and settings** — org profile, invites with roles.
- [x] **1.2 Vehicles list and detail** — CRUD, status filters, detail with specs/photos/history.
- [x] **1.3 Vehicle onboarding wizard** — VIN check digit + vPIC decode (offline fallback), photos, registration, safety checklist; vehicles start `onboarding`.
- [x] **1.4 Drivers directory and detail** — renters, identity status, rental history; no earnings/payout fields exist.
- [~] **1.5 Driver identity verification** — consent + camera-only liveness selfie; pass/fail + vendor ref only (no biometric storage); `VerificationEvent` trail. Mock vendor; swap to Stripe Identity/Persona.
- [x] **1.6 Insurance records UI** — policies per vehicle with status pills.
- [x] **1.7 Inspection and service log** — checklists + work orders through statuses.
- [x] **1.8 Rental booking and the assignment guard** — hard block unless driver verified AND insurance verified; reasons surfaced; blocked attempts audited.
- [x] **1.9 Dashboard overview** — KPIs, needs-attention, recent activity from live queries.
- [x] **1.10 Seed data and demo org** — `npm run db:seed`.

## Phase 2 — Payments and insurance (next up; re-read the money model first)

- [ ] **2.1 Stripe Connect setup and operator onboarding** — connected accounts, KYC, payout eligibility gating.
- [ ] **2.2 Collect rental payment from the driver** — PaymentIntent + application fee + separate deposit hold.
- [ ] **2.3 Operator payouts** — balance + schedule; confirm in code no payout path targets a Driver.
- [ ] **2.4 Refunds and deposit release** — the only money back to a driver; audited.
- [ ] **2.5 Payments ledger and reconciliation** — every row attributed; totals reconcile to Stripe. (UI shape already built on mock data.)
- [ ] **2.6 Webhooks and idempotency** — verified handlers, exactly-once processing.
- [ ] **2.7 Insurance verification (Canopy Connect)** — replace mock adapter; wire into the assignment guard. (Interface ready.)
- [ ] **2.8 Scheduled jobs** — nightly insurance re-checks, license-expiry reminders.
- [ ] **2.9 Receipts and statements** — driver receipts; operator statements that tie to the ledger.

## Phase 3 — Scale (demand-driven)

- [ ] 3.1 Driver-facing app (mobile/PWA) · [ ] 3.2 Telematics · [ ] 3.3 Reporting and exports · [ ] 3.4 Enterprise/multi-org (SSO, granular roles) · [ ] 3.5 Notifications · [ ] 3.6 SOC 2 readiness · [ ] 3.7 Performance and scaling.

## Critical-path summary

Foundations (0.1 → 0.5 → 0.6) unblock everything. The MVP spine is 1.3 + 1.5 + 1.8 (built). Payments depend on 2.1 before any charge; 2.7 closes the loop on the guard. Ship a pilot at the end of Phase 2.

> Review note: anything touching auth, payments, or biometric data gets a personal review before it ships.
