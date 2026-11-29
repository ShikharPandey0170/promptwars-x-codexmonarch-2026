# Phase 3: Risk Scoring + Duplicate Detection — Plan

## Goal
Add an explainable deterministic + AI risk scoring engine (`src/lib/risk-engine.ts`), exact file-hash and normalized-field fingerprint duplicate detection, `auditLogs` entries (`RISK_SCORED` / `DUPLICATE_DETECTED`), and an `impeccable`-styled `/dashboard/offers` + `/dashboard/offers/[id]` offer detail view.

## Ponytail Dependency Justification
- Zero new dependencies: pure TypeScript functions + Node `crypto` (`sha256`) + existing `firebase-admin`, `zod`, and Tailwind CSS.

## Files Touched
- `src/lib/risk-engine.ts` — Pure signal functions + single `RISK_WEIGHTS` config object, `computeOfferFingerprint()`, `scoreOfferRisk()`, and `mapVerdict()` (`Likely Genuine` / `Suspicious` / `Likely Fake` + `riskLevel` `"LOW" | "MEDIUM" | "HIGH"`).
- `src/app/api/offers/route.ts` — Update `POST` to run blacklist lookup + exact `fileHash` & `fingerprint` duplicate queries + `scoreOfferRisk()`, store `fingerprint`, `riskScore`, `riskLevel`, `verdict`, `riskReasons`, `duplicateStatus`, `duplicateOfferIds`, and append `RISK_SCORED` (+ `DUPLICATE_DETECTED` when matched) to `auditLogs`.
- `src/app/api/offers/[id]/route.ts` — `GET` single offer detail enforcing `requireAuth` + ownership/consent/ADMIN check; returns offer metadata, risk breakdown, duplicate status (without leaking other users' PII/compensation), and private compensation only if owner/ADMIN/active-consent.
- `src/app/dashboard/offers/page.tsx` — Refined list UI with risk score pill, verdict badge, and duplicate indicator linking to `/dashboard/offers/[id]`.
- `src/app/dashboard/offers/[id]/page.tsx` — Offer detail view with Risk Score gauge/badge, itemized `riskReasons`, duplicate alert banner, extracted metadata, and private compensation card.

## Acceptance Criteria
1. **RISK-01 (Explainable Risk Engine):** `src/lib/risk-engine.ts` implements pure signal functions with weights in one config object: Gemini redFlags (fees/deposit >= 75 `HIGH`), free-mail HR domain (+25), HR domain vs company mismatch, missing HR contact (+15), unrealistic CTC/missing fields (+15), and `blacklist` match (>= 85).
2. **RISK-02 (Verdict & Persistence):** `POST /api/offers` computes and persists `riskScore` (0–100), `riskLevel` (`LOW` | `MEDIUM` | `HIGH`), `verdict` (`Likely Genuine` | `Suspicious` | `Likely Fake`), and `riskReasons[]`, plus `RISK_SCORED` in `auditLogs`.
3. **DUP-01 (Exact & Semantic Duplicate Detection):** Computes deterministic SHA-256 `fingerprint` from normalized `(company, role, candidateName, round(ctc), joiningDate || "")`, queries `offers` by `fileHash` and `fingerprint`, sets `duplicateStatus` (`UNIQUE` | `EXACT_FILE_MATCH` | `FIELD_FINGERPRINT_MATCH`) and `duplicateOfferIds` (count/IDs only, zero cross-user PII/compensation leakage), and logs `DUPLICATE_DETECTED` when matched.
4. **UI-01 (Offers & Detail View):** `/dashboard/offers` and `/dashboard/offers/[id]` render risk score gauge/badge, itemized `riskReasons`, duplicate alert banner, extracted metadata, and owner-gated private compensation with clean, accessible Tailwind UI.

## Verification Checklist
- [ ] `npx tsc --noEmit` exits `0`.
- [ ] `npm run build` exits `0`.
- [ ] Cross-user privacy check: `GET /api/offers/[id]` returns `403` for non-owner/non-consented users, and duplicate detection stores only `duplicateStatus` + `duplicateOfferIds` (never another user's compensation/PII).
- [ ] CodeRabbit CLI review (`--gate major` / `--agent`) passes with 0 major/critical issues before commit.
