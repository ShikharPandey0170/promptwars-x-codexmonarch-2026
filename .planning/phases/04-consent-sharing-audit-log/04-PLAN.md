# Phase 4: Consent-Based Compensation Sharing + Audit Log — Plan

## Goal
Enable offer owners to grant and revoke time-limited consent (`consentGrants`) for specific recipient emails to view private compensation, enforce consent in `GET /api/offers/[id]` + `firestore.rules`, log `CONSENT_GRANTED`, `CONSENT_REVOKED`, and `COMPENSATION_ACCESSED` in `auditLogs`, and provide an immutable audit log viewer (`/dashboard/audit` + per-offer timeline).

## Ponytail Dependency Justification
- Zero new dependencies: uses existing `firebase-admin`, `zod`, Next.js App Router, and Tailwind CSS.
- Avoids Firestore composite index traps by filtering `consentGrants` expiry/revocation and per-user `auditLogs` in memory.

## Files Touched
- `src/lib/schemas.ts` — Add `CreateConsentBodySchema` (`recipientEmail`, `expiresInHours` 1–720, default 72).
- `src/app/api/offers/[id]/consent/route.ts` — `GET` (list grants, owner/ADMIN only) and `POST` (create grant + `CONSENT_GRANTED` audit log, owner only).
- `src/app/api/offers/[id]/consent/[grantId]/route.ts` — `DELETE` (revoke grant + `CONSENT_REVOKED` audit log, owner only).
- `src/app/api/offers/[id]/route.ts` — Allow authenticated recipients to view public verification summary; gate `compensation` behind owner / ADMIN / active `consentGrants` match (`recipientEmail` case-insensitive, `revokedAt === null`, `expiresAt > now`); log `COMPENSATION_ACCESSED` when accessed via consent.
- `src/app/api/audit-logs/route.ts` — `GET` recent audit logs (owner's offers/actions, or all for `ADMIN`, limit 100).
- `src/app/dashboard/offers/[id]/page.tsx` — Add "Share Compensation with Consent" manager (email, expiry, copy link, revoke) for owners, recipient verification view, and recent activity timeline.
- `src/app/dashboard/audit/page.tsx` — Immutable audit log ledger table.
- `src/app/dashboard/page.tsx` — Add link to `/dashboard/audit`.
- `firestore.rules` — Add `consentGrants/{grantId}` read/write rules (`write: if false`).

## Acceptance Criteria
1. **CONS-01 (Consent Grant & Revoke):** Owners can grant (`POST /api/offers/[id]/consent`) and revoke (`DELETE /api/offers/[id]/consent/[grantId]`) compensation access with `recipientEmail` (normalized lowercase) and `expiresInHours` (1–720); non-owners receive `403`.
2. **CONS-02 (Consent Enforcement):** `GET /api/offers/[id]` returns public verification summary to authenticated users, and returns `compensation` ONLY to owner, `ADMIN`, or a recipient whose verified email matches an active, non-revoked, non-expired `consentGrants` doc; logs `COMPENSATION_ACCESSED`.
3. **AUDIT-01 (Immutable Audit Log):** `CONSENT_GRANTED`, `CONSENT_REVOKED`, and `COMPENSATION_ACCESSED` append to `auditLogs`; `GET /api/audit-logs` and `/dashboard/audit` display chronological events scoped by ownership/ADMIN; `firestore.rules` keeps `auditLogs` append-only.

## Verification Checklist
- [ ] `npx tsc --noEmit` exits `0`.
- [ ] `npm run build` exits `0`.
- [ ] Case-insensitive email matching & expired/revoked grant rejection verified.
- [ ] CodeRabbit CLI review passes with 0 major/critical issues before commit.
