# ProofSec Overnight Engineering Report

**Branch:** `feat/architecture-and-runtime-guardrails`  
**Date:** 2026-12-08  

---

## 1. Architectural Improvements & Hardening (Phase 2)

- **Centralized Zod Environment Configuration (`src/lib/env.ts`):** Replaced eager throw-on-import validation with lazy, Zod-typed `getEnv()`, `requireGeminiKey()`, and `requireSupabaseEnv()`, enabling offline testing, `next build`, and CLI execution without requiring external cloud credentials at import time.
- **Security Hygiene & Secret Removal:**
  - Removed the hardcoded OpenRouter API key from `src/lib/security/providers/GeminiProvider.ts`.
  - Fixed invalid CORS configuration in `next.config.ts` (`Access-Control-Allow-Credentials: true` + `Access-Control-Allow-Origin: *` replaced with `ALLOWED_ORIGINS`).
  - Added `requireApiOrSessionAuth()` in `src/lib/auth/server.ts` supporting `Authorization: Bearer <API_SECRET_TOKEN>` / `x-api-key` alongside Supabase sessions.
- **Reliability, Timeouts & Circuit Breakers:**
  - Added `src/lib/resilience/circuitBreaker.ts` (`CircuitBreaker` + `fetchWithTimeout`) and wired it into `GeminiProvider` and the runtime guardrail proxy.
  - Added in-memory fallback and structured `logger` telemetry to `src/lib/security/rateLimit.ts` and `src/lib/security/audit.ts`, and removed duplicated rate-limiting logic from `src/app/api/scan/route.ts`.
  - Added Zod request validation and guaranteed `workspaceManager.cleanup()` in `finally` in `src/app/api/scan/route.ts` and `src/app/api/chat/route.ts`.
  - Lazy-initialized Supabase in `WorkspaceManager.ts` and deduplicated Zip Slip checks into `extractZipSafely()`.
  - Fixed baseline TypeScript error in `src/app/dashboard/investigate/configure/page.tsx` (`repoId` -> `repo`) and `AIProvider` interface typing in `src/lib/security/providers/AIProvider.ts`.

---

## 2. New Modules, Endpoints, CLI & UI Views (Phase 3)

### Runtime Guardrail & API Traffic Interceptor
- **Core Modules:** `src/lib/guardrails/types.ts`, `detectors/promptInjection.ts`, `detectors/sensitiveData.ts`, `guardrailStore.ts`, `policyEngine.ts`, `proxyInterceptor.ts`
- **API Routes:**
  - `POST /api/guardrails/intercept`
  - `GET /api/guardrails/events`
  - `GET / PUT /api/guardrails/policies`
- **Dashboard:** `src/app/dashboard/guardrails/page.tsx`

### Dynamic DAST & Adversarial Red-Teaming Engine
- **Core Modules:** `src/lib/dast/types.ts`, `suites/attackSuites.ts`, `dastStore.ts`, `dastRunner.ts`
- **API Routes:** `GET / POST /api/dast/scan`
- **Dashboard:** `src/app/dashboard/red-team/page.tsx`

### Regulatory Compliance Engine (EU AI Act & India DPDP Act)
- **Core Modules:** `src/lib/compliance/types.ts`, `controls/euAiAct.ts`, `controls/indiaDpdp.ts`, `complianceEngine.ts`
- **API Routes:** `GET /api/compliance/report?framework=ALL|EU_AI_ACT|INDIA_DPDP&format=json|md|html`
- **Dashboard:** `src/app/dashboard/compliance/page.tsx`

### Unified CLI
- `src/cli/proofsec.ts` (`npm run cli -- proxy | dast | events | compliance`)

---

## 3. Verification Results

- `npm test` (`tsx --test tests/unit/*.test.ts`): **13 passed, 0 failed** (offline, mocked upstream HTTP & local mock DAST targets).
- `npx tsc --noEmit`: **0 errors**.
- `npm run lint` (`eslint src/`): **0 errors** (pre-existing warnings in legacy files only).
- CLI smoke tests (`npm run cli -- dast --target mock://hardened`, `events`, `compliance`): **all exited 0**.

---

## 4. Manual Configuration / API Keys Needed Next

Set the following environment variables in `.env.local` for full cloud/DB/LLM operation:
- `GEMINI_API_KEY` — Google Gemini API key for SAST AI fallback and Copilot chat.
- `OPENROUTER_API_KEY` — Optional fallback LLM provider key.
- `DATABASE_URL` — PostgreSQL connection string for Prisma persistence.
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase Auth & Storage.
- `API_SECRET_TOKEN` — Optional bearer token for headless CLI / API authentication.
- `GUARDRAIL_UPSTREAM_URL` — Default upstream LLM/agent endpoint when running the runtime proxy.
