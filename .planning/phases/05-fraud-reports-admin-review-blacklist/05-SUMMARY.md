# Phase 5 Summary: Fraud Reports + Admin Review + Evidence-Backed Blacklist

## Completed
- **FRAUD-01 (PASS):** `POST /api/reports` enforces `requireAuth`, per-UID rate limit (`10/min`), Zod validation (`CreateReportBodySchema`), optional offer snapshot attachment, and logs `FRAUD_REPORT_SUBMITTED`. `GET /api/reports` scopes to reporter unless `ADMIN`.
- **FRAUD-02 (PASS):** `POST /api/admin/reports/[id]/review` enforces `ADMIN` (`403` otherwise), runs inside `db.runTransaction` (rejects non-`PENDING` with `409`), upserts `blacklist` deterministically on `APPROVED`, re-scores matching existing offers against the updated blacklist (`>= 85`), and logs `FRAUD_REPORT_REVIEWED` + `BLACKLIST_UPDATED`.
- **FRAUD-03 (PASS):** `GET /api/blacklist` and `/blacklist` expose public searchable verified entries without reporter/admin PII; `firestore.rules` locks client writes on `fraudReports` and `blacklist`.
- **UI (PASS):** Added `/dashboard/reports` (with `?offerId=` prefill & "Report Fraud" button on `/dashboard/offers/[id]`), `/dashboard/admin` moderation queue, and `/blacklist` public directory.
