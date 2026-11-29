# Phase 2: Upload + Gemini Extraction — Plan

## Goal
Enable `CANDIDATE` and `HR` users to upload an offer letter (PDF/PNG/JPEG/WEBP, max 5MB), extract structured offer fields + red flags via `gemini-2.5-flash` (server-side REST `fetch`, zero new dependencies), review/edit them in a confirmation form (with manual-entry fallback on Gemini failure), and save the offer to Firestore with compensation isolated in `offers/{offerId}/private/compensation` and an `OFFER_UPLOADED` entry in `auditLogs`.

## Ponytail Dependency Justification
- Zero new dependencies: uses native Node `crypto` (`sha256`), native `fetch` to Gemini REST API (`gemini-2.5-flash`), and existing `zod` + `firebase-admin`.
- Storage override: skips Firebase Storage (Blaze-only) and removes unused `storage.rules` / `storage` references, storing `fileHash`, `fileName`, `mimeType`, public offer fields, and `redFlags` directly in Firestore.

## Files Touched
- `src/lib/schemas.ts` — Add `ExtractedOfferSchema`, `SaveOfferBodySchema`, `OfferSummarySchema`.
- `src/lib/rate-limit.ts` — Minimal in-memory per-UID rate limiter for upload/extract routes.
- `src/lib/gemini.ts` — Server-only `extractOfferWithGemini(bytes, mimeType)` using `gemini-2.5-flash` REST API with strict JSON schema + prompt-injection boundary.
- `src/app/api/offers/extract/route.ts` — `POST`: `requireAuth(['CANDIDATE', 'HR'])`, rate-limit, validate file type/size (<=5MB), compute SHA-256 `fileHash`, call Gemini, return `{ extracted, fileHash, fileName, mimeType }`.
- `src/app/api/offers/route.ts` — `GET` (list caller's own offers) & `POST` (validate confirmed fields with Zod, save `offers/{offerId}` + `offers/{offerId}/private/compensation` + `auditLogs` `OFFER_UPLOADED`).
- `src/app/dashboard/upload/page.tsx` — File picker + preview, Extract button + loading state, Gemini failure manual-entry fallback, editable confirmation form + redFlags list, Save -> `/dashboard/offers`.
- `src/app/dashboard/offers/page.tsx` — List caller's own saved offers with status & red flags.
- `src/app/dashboard/page.tsx` — Add navigation links to `/dashboard/upload` and `/dashboard/offers`.
- `src/lib/firebase-client.ts`, `firebase.json`, `firestore.rules`, `storage.rules` (deleted) — Remove unused Storage references; align `firestore.rules` with `ownerUid`.

## Acceptance Criteria
1. **EXT-01 (Upload & Validation):** `POST /api/offers/extract` enforces `requireAuth(request, ['CANDIDATE', 'HR'])`, rate-limits per UID, rejects unsupported MIME types and files > 5MB with `400`, and computes SHA-256 `fileHash`.
2. **EXT-02 (Gemini Extraction):** Calls `gemini-2.5-flash` server-side only (`GEMINI_API_KEY` never exposed to client) with strict JSON schema `{ company, role, candidateName, ctc, currency, joiningDate, hrName, hrEmail, location, redFlags[] }`, treats document content strictly as untrusted data, validates output with Zod, and does NOT persist to Firestore.
3. **EXT-03 (Save & Compensation Isolation):** `POST /api/offers` enforces `requireAuth(['CANDIDATE', 'HR'])`, validates confirmed fields with Zod, writes public fields + `fileHash` + `redFlags` to `offers/{offerId}`, writes `ctc`, `currency`, `joiningDate` to `offers/{offerId}/private/compensation`, and appends `OFFER_UPLOADED` to `auditLogs`.
4. **EXT-04 (Upload UI & Fallback):** `/dashboard/upload` provides file picker + preview, Extract loading state, editable confirmation form pre-filled from extraction, displays `redFlags`, and allows manual entry if Gemini fails/times out.
5. **EXT-05 (Offers List & Storage Cleanup):** `/dashboard/offers` lists the authenticated user's own offers via `GET /api/offers`; unused Firebase Storage rules/config removed.

## Verification Checklist
- [ ] `npx tsc --noEmit` exits `0`.
- [ ] `npm run build` exits `0`.
- [ ] Secret-leakage check confirms `GEMINI_API_KEY` appears only in server-only `src/lib/gemini.ts`.
- [ ] `storage.rules` removed and `firebase.json` / `firebase-client.ts` have no unused Storage references.
- [ ] CodeRabbit CLI review (`--gate major` / `--agent`) passes with 0 major/critical issues before commit.
