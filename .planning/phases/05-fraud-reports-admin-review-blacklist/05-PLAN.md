# Phase 5: Fraud Reports + Admin Review + Evidence-Backed Blacklist — Plan

## Goal
Allow authenticated users to submit evidence-backed fraud reports (`POST /api/reports`), enable `ADMIN` moderators to transactionally approve/reject reports (`POST /api/admin/reports/[id]/review`), upsert verified entities into the public `blacklist` (re-scoring matching existing offers to `>= 85`), and provide `/dashboard/reports`, `/dashboard/admin`, and `/blacklist` UIs.

## Ponytail Dependency Justification
- Zero new dependencies: uses existing `firebase-admin`, `zod`, Node `crypto`, Next.js App Router, and Tailwind CSS.

## Files Touched
- `src/lib/schemas.ts` — Add `CreateReportBodySchema`, `ReviewReportBodySchema`.
- `src/lib/risk-engine.ts` — Support `companyName` on `BlacklistMatchInput` and export `isFreeWebmailDomain()`.
- `firestore.rules` — Lock `fraudReports` (`create, update, delete: if false`) and `blacklist` (`read: if true`, `write: if false`).
- `src/app/api/reports/route.ts` — `POST` (rate-limited, Zod-validated, optional offer snapshot, `FRAUD_REPORT_SUBMITTED` audit log) & `GET` (all for `ADMIN`, own for non-admin).
- `src/app/api/admin/reports/[id]/review/route.ts` — `POST` (`ADMIN` only, transactional `PENDING` check, blacklist upsert, offer re-scoring, `FRAUD_REPORT_REVIEWED` + `BLACKLIST_UPDATED` audit logs).
- `src/app/api/blacklist/route.ts` — `GET` public searchable blacklist (no reporter/admin PII).
- `src/app/dashboard/reports/page.tsx` — Fraud report submission form (with `?offerId=` prefill) + user's reports list.
- `src/app/dashboard/admin/page.tsx` — `ADMIN`-only moderation queue + Approve/Reject controls + recent audit activity.
- `src/app/blacklist/page.tsx` — Public searchable Blacklist Directory.
- `src/app/dashboard/page.tsx`, `src/app/dashboard/offers/[id]/page.tsx`, `src/app/page.tsx` — Navigation links and "Report Fraud" button.

## Acceptance Criteria
1. **FRAUD-01 (Submit & List Reports):** `POST /api/reports` enforces `requireAuth`, rate-limits per UID, validates non-empty `description` and `evidenceSummary`, attaches offer snapshot if `offerId` is given, and logs `FRAUD_REPORT_SUBMITTED`. `GET /api/reports` scopes to reporter unless `ADMIN`.
2. **FRAUD-02 (Transactional Admin Review & Blacklist):** `POST /api/admin/reports/[id]/review` enforces `ADMIN` (`403` otherwise), rejects non-`PENDING` reports (`409`), updates report + upserts `blacklist` atomically on `APPROVED`, re-scores matching offers (`>= 85`), and logs `FRAUD_REPORT_REVIEWED` + `BLACKLIST_UPDATED`.
3. **FRAUD-03 (Public Blacklist & Rules):** `GET /api/blacklist` and `/blacklist` expose verified entries with zero reporter PII; `firestore.rules` locks client writes on `fraudReports` and `blacklist`.

## Verification Checklist
- [ ] `npx tsc --noEmit` exits `0`.
- [ ] `npm run build` exits `0`.
- [ ] CodeRabbit CLI review passes with 0 major/critical issues before commit.
