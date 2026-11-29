# TrustOffer — PromptWars 2026 Evaluation Evidence

## 1. Code Quality
- **Implemented:** Strict TypeScript (`tsconfig.json` `strict: true`), Zod schema validation across all API inputs and Gemini extraction outputs, and shared helpers eliminating duplication (`src/lib/api-utils.ts` `parseJsonBody`, `src/lib/consent-utils.ts` `findActiveConsent`, `src/lib/upload-validation.ts` `matchesMagicBytes`, and `src/components/*` reusable UI primitives).
- **Relevant Files:** `src/lib/schemas.ts`, `src/lib/api-utils.ts`, `src/lib/consent-utils.ts`, `src/lib/upload-validation.ts`, `src/components/*.tsx`.
- **Tests / Results:** `npx tsc --noEmit` exited `0` (zero errors).
- **Remaining Limitations:** Only `src/app/api/auth/register/route.ts` was refactored to use `parseJsonBody` in this pass; other routes retain inline `request.json()` + `safeParse` with identical behavior.

## 2. Security
- **Implemented:**
  - Server-side Firebase ID token verification (`verifyIdToken(token, true)`) in `src/lib/auth-server.ts` checking revoked/disabled accounts.
  - Custom role claims (`CANDIDATE`, `HR`, `ADMIN`) set server-side; `SelfRegisterRoleSchema` and `firestore.rules` block `ADMIN` self-escalation.
  - Compensation isolated in `offers/{offerId}/private/compensation` and gated by owner, `ADMIN`, or active non-revoked/non-expired `consentGrants` match (`findActiveConsent`).
  - `auditLogs`, `fraudReports`, `blacklist`, `consentGrants`, and `offers` locked against client writes in `firestore.rules`.
  - Streaming body size cap (`5.25 MB` -> `413`), `5 MB` file cap, MIME + magic-byte validation, and per-UID rate limiting (`10 req/min`) with stale-key eviction (`src/lib/rate-limit.ts`).
  - `GEMINI_API_KEY` and `FIREBASE_ADMIN_*` strictly server-only (verified by grep on `src/`).
- **Tests / Results:** Automated tests 7, 8, 9, 10, 11 in `tests/trustoffer.test.ts` (`PASS`); secret-leakage grep (`PASS`, 0 client occurrences).
- **Remaining Limitations:** In-memory rate limiter is process-local (multi-instance serverless deployments require Redis/Upstash). Firebase Emulator rules tests were not run because `firebase` CLI is not installed locally.

## 3. Efficiency
- **Implemented:**
  - Transactional `offerHashes/{sha256}` and `offerFingerprints/{sha256}` index lookups in `POST /api/offers` (O(1) document reads instead of full-collection scans).
  - Filtered retroactive re-scoring in `POST /api/admin/reports/[id]/review` to skip unrelated offers before reading `private/compensation` subcollections, with a 400-write batch cap.
  - Stale-key eviction in `src/lib/rate-limit.ts` when `windows.size > 500`.
  - `next/font/google` font optimization (`Instrument Sans`, `Newsreader`, `JetBrains Mono`) and zero unnecessary third-party UI/state libraries.
- **Tests / Results:** `npm run build` succeeded (`0` errors across all 22 routes; shared first-load JS `103 kB`).
- **Remaining Limitations:** `GET /api/audit-logs` (non-admin) and `GET /api/blacklist` perform in-memory sorting to avoid composite index requirements on fresh Firestore projects.

## 4. Testing
- **Implemented:** Automated test suite in `tests/trustoffer.test.ts` (`npm test` via `tsx --test`).
- **Tests Performed & Actual Results (`11/11 PASS`):**
  1. Genuine corporate offer risk scoring (`LOW`, `0/100`) — **PASS**
  2. Free webmail HR domain detection (`+25`) — **PASS**
  3. Deposit/fee scam detection (`>= 75`) + `"feedback"` non-false-positive — **PASS**
  4. Registrable domain vs. company mismatch (`acme.scammer.com` vs. `careers.acme.com`) — **PASS**
  5. Normalized offer fingerprint determinism — **PASS**
  6. Blacklist matching (`>= 85`) + partial-word false-positive guard — **PASS**
  7. Consent case-insensitive email, expiration, and revocation enforcement — **PASS**
  8. Unauthorized Bearer token rejection (`401`) — **PASS**
  9. File upload magic-byte & MIME validation — **PASS**
  10. Zod schema validation (`ADMIN` self-signup blocked, offer/consent/report/review schemas) — **PASS**
  11. Rate limiter cap (`10 req/min`) enforcement — **PASS**
- **Remaining Limitations:** Authenticated end-to-end API route tests against live Firestore/Gemini (`HR` and `ADMIN` browser flows) were not executed in this automated suite (only unit/helper + live Candidate/public browser flows were executed).

## 5. Accessibility
- **Implemented:**
  - Skip-to-content link (`#main-content`) in `src/app/dashboard/layout.tsx`.
  - Mobile navigation drawer with `role="dialog"`, `aria-modal="true"`, backdrop scrim, and `Escape` key dismissal in `src/components/DashboardSidebar.tsx`.
  - Explicit `<label htmlFor>` associations on all form inputs, `aria-pressed` on toggle buttons, `aria-live="polite"` on `ToastNotification`, and `prefers-reduced-motion` support in `src/app/globals.css`.
  - Responsive mobile layouts verified at `390x844` (including dedicated mobile card view on `/blacklist` and wrapping filter tabs on `/dashboard/reports`).
- **Tests / Results:** Verified in live headless Chromium via `browser` subagent at `1280x800` and `390x844` (`PASS` on `/blacklist`, `/dashboard/reports`, `/dashboard/audit`, and `/dashboard` mobile drawer).
- **Remaining Limitations:** Full screen-reader (NVDA/VoiceOver) manual audit was not performed.

## 6. Problem Statement Alignment
- **Verified Features:**
  - (A–B) Candidate & HR upload/verification (`src/app/dashboard/upload/page.tsx`, `src/app/dashboard/offers/page.tsx`).
  - (C) Gemini 2.5 Flash structured extraction (`src/lib/gemini.ts`) with manual-entry fallback.
  - (D) Explainable 0–100 risk engine (`src/lib/risk-engine.ts`).
  - (E) Exact SHA-256 + normalized field fingerprint duplicate detection (`src/app/api/offers/route.ts`).
  - (F–G) Consent-gated compensation vault + one-click revocation (`src/app/api/offers/[id]/consent/**`).
  - (H–J) Evidence-backed fraud reporting (`src/app/api/reports/route.ts`), admin moderation (`src/app/api/admin/reports/[id]/review/route.ts`), and public searchable blacklist (`src/app/blacklist/page.tsx`).
  - Explicit UI distinction between AI risk assessment, duplicate detection, and employer confirmation (`src/app/dashboard/offers/[id]/page.tsx`).
