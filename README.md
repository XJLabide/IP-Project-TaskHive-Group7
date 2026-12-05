# TaskHive

TaskHive is a marketplace for adults across the Philippines to post and complete local community tasks and a curated set of remote work. Local categories are errands, delivery, cleaning, repairs, moving, and tutoring; remote categories are tutoring, writing, design, and translation. One account can act as both a Poster and a Tasker. See [the SRS](docs/SRS.md) and [user flows](docs/Design%20Guidelines/USER_FLOWS.md) for the approved product direction.

The application is full-stack. Guests browse; signed-in accounts post tasks, apply, chat, hire, pay through a hosted checkout, confirm completion, and review. Marketplace records are persisted in PostgreSQL — the production UI is not backed by client-side mock data.

## Stack

- Next.js App Router + React + TypeScript
- REST API route handlers under `src/app/api`; the browser only calls this API
- Firebase Authentication for identity and server-verified session cookies
- Prisma + Supabase PostgreSQL for marketplace data
- Hosted checkout adapters for Maya sandbox, Stripe, and PayMongo (no provider is final)
- Upstash QStash for async email jobs and Resend for delivery
- Cloudinary for uploads, Leaflet + OpenStreetMap + Photon for maps and address search
- GitHub Actions CI (lint, typecheck, tests, Prisma validation, build)

## The marketplace loop

1. A Poster publishes a task (`draft` → `open`).
2. Taskers browse an approximate service area and apply with a bid (bidding tasks) or a request (fixed-price tasks).
3. The Poster hires exactly one Tasker inside a DB transaction; the task enters `pending_payment` with a hold window. Other applications stay pending.
4. Hosted checkout confirms payment on the provider webhook — never on the redirect alone — activating the assignment and revealing the exact service address to the assigned Tasker.
5. The Tasker marks the work finished with evidence; the Poster confirms and releases the payout, or it auto-releases 48 hours after submission unless a dispute is opened.
6. Both sides can review after release. Disputes, cancellations, and reports go to Admin review.

The exact address stays hidden until payment succeeds and the assignment activates. Reviews publish when both participants review or after a 14-day window.

## Getting Started

```bash
pnpm install
cp .env.example .env.local
pnpm prisma:generate
pnpm dev
```

Open `http://localhost:3000`. `.env.example` lists every variable the app, scripts, and tests read, grouped by service.

## Useful Commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm prisma:validate
pnpm build
pnpm verify
pnpm providers:check
```

`pnpm verify` runs lint, typecheck, Prisma validation, tests, and a production build.

## Testing

`pnpm test` runs the unit and HTTP route suites (600+ tests) with Vitest. CI additionally runs the disposable PostgreSQL security and integration suites against a migrated database; those require explicit test URLs and never fall back to `DATABASE_URL`.

## Important Notes

- No payment provider is final. Maya sandbox is used to evaluate hosted checkout; Stripe and PayMongo adapters exist behind the same interface. The 5% TaskHive fee is provisional and deducted from the Tasker payout.
- TaskHive must not describe provider-managed payout as legal escrow.
- Production checkout remains disabled until provider eligibility and required capabilities are confirmed.
- Admin is global across the whole TaskHive app, not per community.
- Legal, privacy, consumer, tax, verification, and payment requirements still need qualified review before production launch.
