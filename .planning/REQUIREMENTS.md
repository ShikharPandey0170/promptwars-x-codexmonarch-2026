# TrustOffer Requirements

## P1: Scaffold + Auth + Roles + Firestore Rules
- [ ] **AUTH-01**: Next.js App Router (TypeScript) + Tailwind CSS scaffolded with Firebase Client & Admin SDKs.
- [ ] **AUTH-02**: Firebase Auth sign-up / sign-in / sign-out with role selection (`CANDIDATE`, `HR`, `ADMIN`) stored in Firestore `users/{uid}` and enforced server-side.
- [ ] **AUTH-03**: Server-side auth helper verifying Firebase ID tokens from `Authorization: Bearer <token>` (or session cookie) and resolving role/ownership on every API route.
- [ ] **AUTH-04**: Zod validation schemas for auth/user profiles and `.env.example` with all required server/client env vars (no secrets in client code).
- [ ] **AUTH-05**: `firestore.rules` and `storage.rules` enforcing role-based access, ownership, consent-gated compensation visibility, and append-only audit logs.
- [ ] **AUTH-06**: Minimal landing/auth UI + role-aware dashboard shell (`/dashboard`) with protected route handling.

## P2: Upload + Gemini Extraction
- [ ] **EXT-01**: PDF/image upload to Firebase Storage with file type/size limits and rate limiting.
- [ ] **EXT-02**: Server-side `/api/offers/extract` route calling `gemini-2.5-flash` with strict JSON schema `{company, role, candidateName, ctc, currency, joiningDate, hrName, hrEmail, location, redFlags[]}` validated by Zod.
- [ ] **EXT-03**: Editable confirmation form before saving offer to Firestore.

## P3: Risk Scoring + Duplicate Detection
- [ ] **RISK-01**: Explainable risk score (0–100) with pure signal functions and single config object for weights.
- [ ] **RISK-02**: Verdict (`Likely Genuine` / `Suspicious` / `Likely Fake`) + human-readable reasons + verification badge on genuine offers.
- [ ] **DUP-01**: SHA-256 file hash (exact duplicate) + normalized-field fingerprint (`company+role+candidateName+ctc+joiningDate`) for near-duplicate detection.

## P4: Consent Sharing + Audit Log
- [ ] **CONS-01**: Compensation fields hidden by default; candidate grants/revokes viewer (HR/company) access with expiry.
- [ ] **CONS-02**: Enforced in both Firestore security rules and server routes.
- [ ] **AUDIT-01**: Immutable append-only `auditLogs` collection logging every grant/revoke/view/upload/review action.

## P5: Fraud Reports + Admin Review + Blacklist
- [ ] **FRAUD-01**: Any user can report offer/company/recruiter with reason + mandatory evidence upload (rate-limited).
- [ ] **FRAUD-02**: Admin reviews reports (approve/reject); only verified reports add entity to public `blacklist` with evidence link, admin ID, timestamp.
- [ ] **FRAUD-03**: Publicly searchable `/blacklist` page that also feeds the risk score.

## P6: Seed Data, Polish, Deploy, README
- [ ] **DEMO-01**: Seed script with 1 candidate, 1 HR, 1 admin, 3 sample offers (genuine, fake, duplicate), 1 blacklisted company.
- [ ] **DEMO-02**: End-to-end 3-minute demo flow verified, README + deployment ready.
