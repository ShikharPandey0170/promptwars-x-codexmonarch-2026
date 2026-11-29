# Phase 2 Summary: Upload + Gemini Extraction

## Completed
- **EXT-01 (PASS):** `POST /api/offers/extract` enforces `requireAuth(['CANDIDATE', 'HR'])`, per-UID sliding-window rate limit (`10/min`), streaming request body cap (`5.25MB` -> `413`), MIME + magic-byte validation (PDF/PNG/JPEG/WEBP, `<=5MB`), and SHA-256 `fileHash`.
- **EXT-02 (PASS):** `src/lib/gemini.ts` calls `gemini-2.5-flash` (overridable via `GEMINI_MODEL`) via server-only `fetch` using `GEMINI_API_KEY`, treats document bytes strictly as untrusted data, validates structured JSON with `ExtractedOfferSchema`, and returns without writing to Firestore.
- **EXT-03 (PASS):** `POST /api/offers` enforces `requireAuth(['CANDIDATE', 'HR'])`, validates confirmed fields with `SaveOfferBodySchema`, and atomically writes `offers/{offerId}`, `offers/{offerId}/private/compensation` (`ctc`, `currency`, `joiningDate`), and `auditLogs` (`OFFER_UPLOADED`).
- **EXT-04 (PASS):** `/dashboard/upload` provides file picker + preview, extraction loading state, editable confirmation form with `redFlags` list, and manual-entry fallback if Gemini fails/times out.
- **EXT-05 (PASS):** `/dashboard/offers` lists caller's own offers via `GET /api/offers`; unused Firebase Storage rules/config (`storage.rules`, `firebase.json` storage key, `getClientStorage`) removed.
