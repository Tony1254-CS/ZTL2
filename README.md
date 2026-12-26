# Countersign — AI Vendor Risk & Procurement Intelligence Platform

**AI finds. Code calculates. People decide.**

Countersign compares vendor security questionnaires, independent assurance summaries, and draft contracts side by side, flags verbatim contradictions, enforces six deterministic hard gates in code, and requires dual Evidence + People signatures backed by a tamper-evident SHA-256 audit chain.

## Architecture
- **Frontend & Server API:** Next.js 16 (App Router, strict TypeScript), deployed to Vercel (`sin1` Singapore).
- **Database:** Supabase Postgres 17 (`ap-southeast-1` Singapore) with 25 normalized tables keyed by `(workspace_id, id)`, Row-Level Security (zero public policies), `FOR UPDATE` row locking, idempotency keys, and GIN-indexed `tsvector` full-text search.
- **Pure Risk Engine (`src/lib/engine.ts`):** Shared by server routes, UI previews, and Vitest golden tests.
- **AI Gateway & Rules Fallback (`src/lib/ai-orchestrator.ts` & `src/lib/rules-analyzer.ts`):** Supports Vercel AI Gateway (`google/gemini-2.5-flash` & `anthropic/claude-opus-4.5`) and runs 100% deterministically in Rules mode when the kill switch is active, classification is Restricted, or gateway returns 402/403/429.

## Scripts
- `npm run dev` — Local development server
- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm test` — Vitest golden-table and API governance tests
- `npm run build` — Production build
