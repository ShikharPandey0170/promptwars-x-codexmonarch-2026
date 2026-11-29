# Phase 7: Hardening & Judge Demo Polish — Plan

## Goal
Harden auth redirects, Gemini error mapping (`429`/`503`/timeout), and add 1-click sample offer testing on `/dashboard/upload` plus a printable single-page Verification Certificate on `/dashboard/offers/[id]`.

## Acceptance Criteria
1. **HARD-01 (Safe Auth Redirect):** Unauthenticated visits to `/dashboard/offers/[id]` redirect to `/?redirect=/dashboard/offers/[id]`; signing in/up on `/` redirects back to the safe internal `/dashboard*` path (rejecting external URLs / open redirects).
2. **HARD-02 (Gemini Error Mapping):** `extractOfferWithGemini` and `POST /api/offers/extract` map Gemini `429`, `503`, and timeout errors to clean `429`/`503` JSON responses with `fileHash` preserved for manual fallback.
3. **DEMO-02 (1-Click Sample Offers):** `/dashboard/upload` includes `"Test with sample genuine offer"` and `"Test with sample scam offer"` buttons that synthesize valid in-memory PDFs and run them through `/api/offers/extract`.
4. **DEMO-03 (Printable Certificate):** `/dashboard/offers/[id]` includes `"Print / Save certificate PDF"` with `@media print` rules in `src/app/globals.css` hiding nav chrome and action forms.
