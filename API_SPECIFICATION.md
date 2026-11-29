# TrustOffer — API Specification

All authenticated endpoints require `Authorization: Bearer <firebase-id-token>` and return `Cache-Control: private, no-store`.

| Method | Route | Allowed Roles | Cache Policy | Summary |
|---|---|---|---|---|
| `GET` | `/api/auth/me` | `CANDIDATE`, `HR`, `ADMIN` | Private | Returns authenticated user profile and role |
| `POST` | `/api/auth/register` | Authenticated Firebase User | Private | Provisions `CANDIDATE` or `HR` profile and custom claims |
| `POST` | `/api/offers/extract` | `CANDIDATE`, `HR` | Private | Validates magic bytes (`<= 5 MB`), computes SHA-256, extracts fields via Gemini 2.5 Flash |
| `GET` | `/api/offers` | `CANDIDATE`, `HR`, `ADMIN` | `private, no-store` | Lists offers owned by the caller, sorted newest-first |
| `POST` | `/api/offers` | `CANDIDATE`, `HR` | `private, no-store` | Scores risk against indexed blacklist, checks duplicates, saves offer + private compensation |
| `GET` | `/api/offers/[id]` | `CANDIDATE`, `HR`, `ADMIN` | `private, no-store` | Returns offer certificate; unlocks private compensation only for owner, `ADMIN`, or active consent |
| `GET` | `/api/offers/[id]/consent` | Owner, `ADMIN` | Private | Lists compensation consent grants for an offer |
| `POST` | `/api/offers/[id]/consent` | Offer Owner | Private | Grants time-bound (`1–720h`) compensation access to a recipient email |
| `DELETE` | `/api/offers/[id]/consent/[grantId]` | Offer Owner | Private | Immediately revokes an active consent grant and logs `CONSENT_REVOKED` |
| `GET` | `/api/reports` | `CANDIDATE`, `HR`, `ADMIN` | Private | Lists caller's fraud reports (or all reports for `ADMIN`, filterable by `status`) |
| `POST` | `/api/reports` | `CANDIDATE`, `HR`, `ADMIN` | Private | Submits a fraud report (rate-limited) with optional offer evidence snapshot |
| `POST` | `/api/admin/reports/[id]/review` | `ADMIN` | Private | Approves/rejects a pending report, updates `blacklist`, and batch-rescores matching offers |
| `GET` | `/api/blacklist` | Public (no auth) | `public, s-maxage=60, stale-while-revalidate=300` | Searchable (`?q=`) public blacklist directory with zero reporter PII |
| `GET` | `/api/audit-logs` | `CANDIDATE`, `HR`, `ADMIN` | `private, no-store` | Returns scoped append-only audit events (`ADMIN` sees latest 100 global events) |
