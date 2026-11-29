# TrustOffer — Secure Recruitment Offer Verification & Compensation Ledger

**Live Deployment:** https://promptwars-x-codexmonarch-2026.vercel.app/  
**Event:** PromptWars 2026

## 1. Project Overview
TrustOffer is a consent-first recruitment offer verification platform. It enables job candidates, HR verifiers, and compliance moderators to detect fake or recycled offer letters, share verified compensation details only with explicit time-bound consent, and maintain a public, evidence-backed fraud blacklist.

## 2. Chosen Vertical & Personas
- **Vertical:** HRTech / Recruitment Trust & Fraud Prevention.
- **Personas:**
  - **Candidate (`CANDIDATE`):** Uploads offer letters for AI extraction and risk scoring, views verification certificates, grants/revokes time-limited compensation access, and submits fraud reports.
  - **HR Verifier (`HR`):** Uploads company offers, opens shared verification certificates, and views private compensation only when granted active consent by the candidate.
  - **Platform Moderator (`ADMIN`):** Reviews pending fraud reports with attached evidence, approves/rejects reports (updating the public blacklist and re-scoring matching offers), and inspects the full platform audit ledger.

## 3. Problem Being Solved
Job seekers frequently receive forged offer letters, advance-fee recruitment scams (e.g., refundable laptop/security deposits), and impersonated HR emails from free webmail domains. Meanwhile, legitimate compensation verification during hiring lacks privacy controls—forcing candidates to forward raw offer PDFs over email without revocation or auditability. TrustOffer solves both problems with explainable fraud detection and consent-gated compensation escrow.

## 4. Architecture
```
Roles (Candidate / HR / Admin)
   │
   ▼
Next.js 15 App Router UI (/, /auth, /blacklist, /dashboard/*)
   │  Authorization: Bearer <Firebase ID Token (with custom role claim)>
   ▼
API Routes (Zod Validation + Per-UID Rate Limiter + requireAuth)
   ├──► Gemini 2.5 Flash Extraction (prompt-injection boundary + manual fallback)
   ├──► Deterministic Risk Engine (0–100 score + explainable reasons)
   ├──► Transactional Duplicate Detection (offerHashes + offerFingerprints)
   ├──► Consent-Gated Compensation Vault (offers/{id}/private/compensation)
   ├──► Append-Only Audit Ledger (auditLogs)
   └──► Moderation -> Public Blacklist Loop (fraudReports -> blacklist + re-score)
   │
   ▼
Firebase Admin SDK ──► Cloud Firestore
```

### Firestore Collection Schema
| Collection | Purpose | Client Access (`firestore.rules`) |
|---|---|---|
| `users/{uid}` | User profile + UI role source of truth | Owner/Admin read; create `CANDIDATE`/`HR` only; `uid`/`role` immutable |
| `offers/{offerId}` | Public offer metadata, risk score, verdict, duplicate status | Owner/Admin read; server-only write |
| `offers/{offerId}/private/compensation` | Isolated `ctc`, `currency`, `joiningDate` | Owner/Admin/active-consent read; server-only write |
| `offerHashes/{sha256}` | Exact file-byte SHA-256 index (`offerIds[]`) | Server-only (zero cross-user PII exposure) |
| `offerFingerprints/{sha256}` | Normalized field fingerprint index (`offerIds[]`) | Server-only (zero cross-user PII exposure) |
| `consentGrants/{grantId}` | Time-bound `recipientEmail` grants + `revokedAt` | Owner/verified-recipient/Admin read; server-only write |
| `fraudReports/{reportId}` | User-submitted reports + evidence + offer snapshot | Reporter/Admin read; server-only write |
| `blacklist/{entryId}` | Moderator-verified fraudulent entities & domains | Public read; server-only write |
| `auditLogs/{logId}` | Immutable chronological event ledger | Admin read; server-only write (`create, update, delete: if false`) |

## 5. Technology Stack
- **Frontend & API:** Next.js 15 (App Router, TypeScript), React 19, Tailwind CSS v4
- **Auth & Database:** Firebase Authentication (custom role claims), Cloud Firestore, Firebase Admin SDK
- **AI Extraction:** Google Gemini API (`gemini-2.5-flash`) via server-side `fetch`
- **Validation & Testing:** Zod (`src/lib/schemas.ts`), `node:test` + `tsx` (`11/11` automated tests)

## 6. AI Approach & Risk-Scoring Logic
- **Structured Extraction (`src/lib/gemini.ts`):** Uploaded PDF/PNG/JPEG/WEBP files (`<= 5 MB`, magic-byte verified) are sent inline to `gemini-2.5-flash` with `responseMimeType: "application/json"` and a strict OpenAPI schema (`company`, `role`, `candidateName`, `ctc`, `currency`, `joiningDate`, `hrName`, `hrEmail`, `location`, `redFlags[]`).
- **Prompt-Injection & Fallback:** Document bytes are explicitly framed as untrusted data. Missing fields return `null` (never fabricated). If Gemini returns `429`, `503`, or times out, the API preserves the SHA-256 `fileHash` and opens the manual-entry fallback form.
- **Explainable Risk Engine (`src/lib/risk-engine.ts`):**
  - **Fee/deposit red flags:** `+75` (word-boundary matched) -> `HIGH` (`Likely Fake`).
  - **Free webmail HR domain** (`gmail.com`, `yahoo.com`, etc.): `+25`.
  - **Registrable domain vs. company mismatch:** `+20` (ccTLD-aware).
  - **Missing HR contact or unrealistic CTC outlier:** `+15`.
  - **Other AI red flags:** `+15` each (capped).
  - **Verified blacklist match:** Boosts score to `>= 85`.
  - **Honest Classification:** A low AI risk score (`0–34`) indicates no automated fraud signals were detected—it never claims independent employer countersignature.

## 7. Duplicate Detection Methodology
1. **Exact File Duplicate (`EXACT_FILE_MATCH`):** SHA-256 hash of raw file bytes checked transactionally against `offerHashes/{fileHash}`.
2. **Semantic Field Duplicate (`FIELD_FINGERPRINT_MATCH`):** Deterministic SHA-256 of normalized `company | role | candidateName | round(ctc) | joiningDate` checked transactionally against `offerFingerprints/{fingerprint}`.
3. **Privacy Guarantee:** Duplicate alerts expose only the match type and count—never another submitter's PII or compensation.

## 8. Consent & Privacy Model
- Compensation (`ctc`, `currency`, `joiningDate`) is stored in `offers/{offerId}/private/compensation` and excluded from public offer metadata.
- Owners create time-bound grants (`1–720` hours) for a specific lowercase `recipientEmail` (`POST /api/offers/[id]/consent`) and can revoke them anytime (`DELETE /api/offers/[id]/consent/[grantId]`).
- Every grant, revocation, and consent-based compensation view appends an immutable event (`CONSENT_GRANTED`, `CONSENT_REVOKED`, `COMPENSATION_ACCESSED`) to `auditLogs`.

## 9. Security Architecture
- **Server-Side Auth (`src/lib/auth-server.ts`):** Verifies `Authorization: Bearer <token>` with `verifyIdToken(token, true)` (checking revoked/disabled accounts) and enforces role permissions.
- **Anti-Escalation:** Public registration (`POST /api/auth/register`) only permits `CANDIDATE` or `HR` via `SelfRegisterRoleSchema` and atomic `userRef.create()`. `ADMIN` is provisioned strictly via server-side scripts.
- **Firestore Rules (`firestore.rules`):** Client writes are denied on `offers`, `private/compensation`, `consentGrants`, `fraudReports`, `blacklist`, and `auditLogs`; `users/{uid}` blocks `ADMIN` creation and `uid`/`role` mutation.
- **Input & Upload Limits:** Zod validation on all JSON payloads; streaming `5.25 MB` request cap (`413`), `5 MB` file cap, MIME + magic-byte verification, and per-UID rate limiting (`10 req/min`) on `/api/offers/extract` and `/api/reports`.

## 10. Installation Instructions
```bash
git clone https://github.com/ShikharPandey0170/promptwars-x-codexmonarch-2026.git
cd promptwars-x-codexmonarch-2026
npm install
cp .env.example .env.local
# Fill in your Firebase and Gemini API credentials in .env.local
firebase deploy --only firestore:rules
npm run seed:demo
npm run dev
```

## 11. Environment Variables (Names Only)
See [`.env.example`](.env.example):
- **Client (public):** `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`
- **Server-only (never prefix with `NEXT_PUBLIC_`):** `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `GEMINI_API_KEY`
- **Seed-only (local/demo):** `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`

## 12. Seeded Demo Credentials & Walkthrough
Run `npx tsx --env-file=.env.local scripts/seed-demo.ts` (or `npm run seed:demo` with env loaded) to provision:
- **Candidate:** `candidate.demo@trustoffer.local` / `DemoPass123!`
- **HR Verifier:** `hr.demo@trustoffer.local` / `DemoPass123!`
- **Admin Moderator:** `admin@promptwars.local` / `AdminPassword123!` (or `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`)

Walkthrough:
1. Open `/blacklist` (logged out) to inspect `CyberTech Staffing Pvt Ltd`.
2. Sign in as **Candidate** -> explore `/dashboard`, `/dashboard/offers`, and `/dashboard/upload` (**Test with sample genuine offer** / **Test with sample scam offer**).
3. Sign in as **HR verifier** -> open `/dashboard/offers/demo-offer-genuine` to unlock the **Sealed compensation vault** and generate a `COMPENSATION_ACCESSED` audit entry.
4. Sign in as **Moderator** (`ADMIN`) -> open `/dashboard/admin` and **Approve and blacklist** the pending `Apex Global Solutions` report -> verify `/blacklist` and `/dashboard/audit`.

## 13. Known Limitations & Assumptions
- **In-Memory Rate Limiter:** `src/lib/rate-limit.ts` uses a process-local `Map` with stale-key eviction; multi-instance serverless deployments would need a shared store (e.g., Redis/Upstash) for global rate limiting.
- **No Binary File Bucket:** To operate on Firebase's free Spark plan without Blaze Storage billing, TrustOffer stores SHA-256 file hashes, metadata, extracted fields, and red flags in Firestore rather than persisting raw PDF binaries.
- **Firestore Emulator Tests:** Running live security-rule unit tests locally requires installing the global `firebase` CLI (`firebase-tools`) alongside the JDK.
- **Employer Countersignature:** TrustOffer provides AI risk analysis, duplicate detection, and consent-gated compensation sharing; it does not integrate directly with external corporate HRIS APIs for automated employer countersignature.
