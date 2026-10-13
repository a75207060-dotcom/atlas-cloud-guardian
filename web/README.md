# Persian Agent — web

A coherent slice of the Persian Agent AI operating platform: a Next.js (App Router)
application with a database-driven model registry, a multi-provider adapter layer,
metered streaming chat and a 500-credit/day free plan.

## Stack

- Next.js 16 · React 19 · TypeScript · Tailwind CSS 4
- Prisma ORM + SQLite (dev) — schema is designed to move to PostgreSQL
- Vitest (unit + integration tests for the credit engine)

## Run

```bash
npm install          # also generates the Prisma client (postinstall)
cp .env.example .env # then set DATABASE_URL
npm run db:migrate   # apply migrations
npm run db:seed      # seed providers + model registry
npm run dev
```

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Architecture notes

- **Model registry** (`prisma/schema.prisma`, `prisma/seed.ts`): every model's
  capabilities, access state and credit costs live in the database — the UI never
  hardcodes them. Candidate models ship with
  `verification = "provider_verification_required"`; never present unverified
  capabilities or pricing as facts.
- **Provider adapters** (`src/lib/providers.ts`): OpenAI-compatible (OpenAI, xAI,
  DeepSeek, any custom gateway) and Anthropic streaming adapters behind one
  interface. Without configured credentials a model is honestly reported as
  unavailable — no fake output is ever returned.
- **Credit engine** (`src/lib/credits.ts`, `src/lib/creditEngine.ts`): daily
  500-credit allowance resetting at 00:00 UTC, atomic reservation before
  execution, settlement against actual provider usage, and full refund on
  failure. Concurrency is covered by `tests/creditEngine.integration.test.ts`.
- **Chat pipeline** (`src/app/api/chat/route.ts`): estimate → reserve → stream →
  settle → immutable usage record, all metered server-side.

The `atlas/` Python package in the repository root is a separate, pre-existing
component and is untouched.
