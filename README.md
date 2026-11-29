# TrustOffer — Secure Recruitment Offer Verification Platform

Built for **PromptWars 2026** using **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Firebase Auth & Firestore**, **Gemini API (`gemini-2.5-flash` server-side)**, and **Zod**.

## Architecture & Security Model

- **Server-Side Auth & Custom Claims:** Every API route verifies Firebase ID tokens (`verifyIdToken(token, true)`) via `requireAuth()` in `src/lib/auth-server.ts`. Roles (`CANDIDATE`, `HR`, `ADMIN`) are mirrored into Firebase Auth custom claims (`setCustomUserClaims`) and `users/{uid}`; public sign-up (`POST /api/auth/register`) strictly blocks `ADMIN` self-escalation.
- **Firestore Security Rules (`firestore.rules`):**
  - `offers/{offerId}/private/compensation` is isolated from public offer metadata and locked down to owner, `ADMIN`, or active consent.
  - `consentGrants`, `fraudReports`, `blacklist`, `auditLogs`, and `offers` mutations are server-only (`write: if false` on client), ensuring all writes pass Zod validation and append immutable `auditLogs`.
- **Prompt-Injection Hardening (`src/lib/gemini.ts`):** `GEMINI_API_KEY` is strictly server-only. Uploaded PDF/image bytes are sent inline to `gemini-2.5-flash` with strict JSON schema output and explicit system boundaries treating document text as untrusted data.
- **Explainable Risk Engine (`src/lib/risk-engine.ts`):** Pure signal functions + `RISK_WEIGHTS` config evaluate AI red flags (fee/deposit requests >= 75), free webmail HR domains (+25), registrable domain mismatches (+20), missing HR contact/fields (+15), and verified `blacklist` matches (>= 85).
- **Atomic Duplicate Detection (`POST /api/offers`):** Uses Firestore transactions with `offerHashes/{sha256}` and `offerFingerprints/{sha256}` index docs to detect `EXACT_FILE_MATCH` and `FIELD_FINGERPRINT_MATCH` without exposing other submitters' PII or compensation.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure `.env.local` (never prefix `FIREBASE_ADMIN_*`, `GEMINI_API_KEY`, or `SEED_ADMIN_*` with `NEXT_PUBLIC_`):
   - Client: `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`
   - Server: `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `GEMINI_API_KEY`
   - Seed (optional): `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`

3. Deploy Firestore rules:
   ```bash
   firebase deploy --only firestore:rules
   ```

4. Seed demo data (idempotent — creates 3 users, 3 offers, 1 consent grant, 1 pending fraud report, 1 blacklist entry, and audit logs):
   ```bash
   npm run seed:demo
   ```
   *(Or bootstrap only the Admin account via `npm run seed:admin`.)*

5. Run locally:
   ```bash
   npm run dev
   ```

## 3-Minute Judge Demo Walkthrough

1. **Public Blacklist (`/blacklist`):** Open `/blacklist` from the landing page to view `CyberTech Staffing Pvt Ltd` (`evidenceCount: 3`).
2. **Candidate Flow (`candidate.demo@trustoffer.local` / `DemoPass123!`):**
   - Sign in on `/` (use the **Demo Credentials** card) -> view `/dashboard` KPIs.
   - Open **My Offers** (`/dashboard/offers`) -> see 3 offers:
     - `Stripe` (`Likely Genuine`, `0/100`)
     - `Apex Global Solutions` (`Likely Fake`, `>= 85/100` due to ₹4,500 deposit + Gmail HR)
     - `Stripe` (`FIELD_FINGERPRINT_MATCH` duplicate alert)
   - Open the genuine `Stripe` offer -> inspect **Share Compensation with Consent** (already shared with `hr.demo@trustoffer.local`) and copy the verification link.
   - Open **Upload Offer** (`/dashboard/upload`) -> upload any offer PDF/image to see live `gemini-2.5-flash` extraction + editable confirmation form.
3. **Consent-Gated HR Flow (`hr.demo@trustoffer.local` / `DemoPass123!`):**
   - Sign in as HR and open `/dashboard/offers/demo-offer-genuine` -> compensation (`USD 145,000`) is unlocked via active consent, and `COMPENSATION_ACCESSED` is appended to `auditLogs`.
4. **Admin Moderation & Blacklist Feedback Loop (`admin@promptwars.local` / `AdminPassword123!`):**
   - Sign in as Admin -> open **Admin Queue** (`/dashboard/admin`) -> **Approve & Blacklist** the pending `Apex Global Solutions` report.
   - Visit `/blacklist` to confirm `Apex Global Solutions` is now publicly listed, and check `/dashboard/audit` to inspect the full immutable audit trail.
