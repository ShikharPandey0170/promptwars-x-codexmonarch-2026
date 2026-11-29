# TrustOffer — System Architecture

TrustOffer is an AI-assisted recruitment offer verification and consent-gated compensation ledger built on **Next.js 15 App Router**, **Firebase Authentication**, **Cloud Firestore**, and **Gemini 2.5 Flash**.

## High-Level Data Flow

```
Candidate / HR / Admin Browser (Next.js App Router + Tailwind CSS v4)
   │  Bearer Firebase ID Token (Client SDK -> authFetchJson)
   ▼
Next.js API Route Handlers (src/app/api/**)
   ├── Auth & RBAC Guard (src/lib/auth-server.ts -> Firebase Admin verifyIdToken + custom claims)
   ├── Validation & Caching (src/lib/schemas.ts, src/lib/api-utils.ts)
   ├── Rate Limiter (src/lib/rate-limit.ts -> fail-closed 1000-slot LRU window)
   ├── AI Extraction (src/lib/gemini.ts -> Gemini 2.5 Flash, 15s timeout, MAX_TOKENS guard)
   ├── Deterministic Risk Engine (src/lib/risk-engine.ts -> 0-100 score + explainable reasons)
   └── Cloud Firestore (Firebase Admin SDK)
```

## Key Architectural Decisions

1. **O(1) Indexed Blacklist Matching (`POST /api/offers`):**
   - Offer creation runs parallel indexed queries on `blacklist` (`where('normalizedCompany', '==', ...)` and `where('domain', '==', ...)` with `.select(...)`) rather than scanning the collection.
   - Composite indexes are declared explicitly in `firestore.indexes.json`.
2. **Batch Rescoring (`POST /api/admin/reports/[id]/review`):**
   - Approving a fraud report filters matching offers using projected fields and batch-reads `private/compensation` via `db.getAll(...)` in 400-doc chunks.
3. **Private Compensation Subcollection Isolation:**
   - Public verification metadata is stored on `offers/{offerId}`.
   - Sensitive compensation (`ctc`, `currency`, `joiningDate`) is isolated in `offers/{offerId}/private/compensation` and returned only to the offer owner, `ADMIN`, or an HR recipient with an active, unexpired, unrevoked grant in `consentGrants`.
4. **HTTP Caching Strategy:**
   - Public zero-PII directory (`GET /api/blacklist`): `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`.
   - Authenticated/private endpoints: `Cache-Control: private, no-store`.
