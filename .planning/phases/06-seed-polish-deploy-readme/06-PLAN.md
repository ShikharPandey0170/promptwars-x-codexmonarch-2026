# Phase 6: Demo Seed Data, UI/UX Polish, and Final README — Plan

## Goal
Provide an idempotent demo seed script (`scripts/seed-demo.ts`), a cohesive `impeccable`-polished landing page + persistent `/dashboard/*` navigation layout + KPI overview, and a complete `README.md` with a 3-minute Judge Demo Walkthrough.

## Ponytail Dependency Justification
- Zero new dependencies: uses existing `tsx`, `firebase-admin`, `src/lib/risk-engine.ts`, Next.js App Router layouts, and Tailwind CSS.

## Files Touched
- `package.json` — Add `"seed:demo": "tsx scripts/seed-demo.ts"`.
- `scripts/seed-demo.ts` — Idempotent seed for 3 demo users (`CANDIDATE`, `HR`, `ADMIN`), 3 offers (genuine + active consent, high-risk scam, `FIELD_FINGERPRINT_MATCH` duplicate), 1 `PENDING` fraud report, 1 verified `blacklist` entry, and `auditLogs`.
- `src/app/dashboard/layout.tsx` — Persistent top navigation bar across all `/dashboard/*` routes with role-aware `Admin Queue` link and Sign Out.
- `src/app/dashboard/page.tsx` — Summary KPIs + role-aware quick actions (no duplicate header).
- `src/app/page.tsx` — Sharp 4-pillar hero section, `/blacklist` link, and collapsible "Demo Credentials" card for judges.
- `README.md` — Architecture, stack, security model, setup/seed commands, and 3-minute Judge Demo Walkthrough.

## Acceptance Criteria
1. **DEMO-01 (Idempotent Seed Script):** `scripts/seed-demo.ts` creates/updates 3 demo users (`CANDIDATE`, `HR`, `ADMIN`) with custom claims + `users/{uid}`, 3 deterministic offers (genuine + active consent to HR, high-risk scam, duplicate `FIELD_FINGERPRINT_MATCH`), 1 `PENDING` fraud report, 1 `blacklist` entry, and `auditLogs`.
2. **UI-02 (Cohesive Navigation & Landing):** `/` presents the 4-pillar hero, `/blacklist` link, and judge demo credentials; `/dashboard/layout.tsx` provides persistent navigation across all `/dashboard/*` routes; `/dashboard` displays live summary KPIs.
3. **DOC-01 (README):** `README.md` documents architecture, security model, setup/seed commands, and <3-minute Judge Demo Walkthrough.

## Verification Checklist
- [ ] `npx tsc --noEmit` exits `0`.
- [ ] `npm run build` exits `0`.
- [ ] CodeRabbit CLI / manual security audit passes with 0 major issues.
