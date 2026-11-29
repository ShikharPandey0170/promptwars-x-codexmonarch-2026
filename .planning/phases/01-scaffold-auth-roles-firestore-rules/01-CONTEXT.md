# Phase 1: Scaffold + Auth + Roles + Firestore Rules — Context

## Goal
Scaffold the TrustOffer Next.js (App Router, TypeScript) + Tailwind + Firebase Auth/Firestore/Storage foundation with role-based authentication (`CANDIDATE`, `HR`, `ADMIN`), server-side ID token verification, Zod validation, security rules, `.env.example`, and a minimal auth + role-aware dashboard shell.

## Locked Decisions & Constraints
- **Stack:** Next.js App Router (TypeScript), Tailwind CSS, Firebase (`firebase` client SDK + `firebase-admin` server SDK), `zod`. No extra auth libraries (no NextAuth, no Clerk), no UI component libraries (no shadcn/radix bloat — plain Tailwind).
- **Ponytail Rules:** Smallest complete solution, no premature abstractions, no speculative wrappers, prefer native `fetch`/Web Crypto/Next.js primitives. Justify any new dependency in one line.
- **Roles:** `CANDIDATE`, `HR`, `ADMIN`. Stored in Firestore `users/{uid}` (`{ uid, email, displayName, role, companyName?, createdAt }`).
  - Security rule / server rule: Users can self-register as `CANDIDATE` or `HR` (never self-escalate to `ADMIN` via client write; `ADMIN` is seeded/set via Admin SDK only).
- **Server-side Auth:** Every protected API route uses a shared server helper (`src/lib/auth-server.ts`) that extracts `Authorization: Bearer <idToken>`, verifies via `adminAuth.verifyIdToken(token)`, fetches `users/{uid}` role, and enforces allowed roles (`401` if missing/invalid token, `403` if wrong role).
- **Firestore & Storage Rules:**
  - `users/{uid}`: owner can read; owner can create with role `CANDIDATE` or `HR` only; owner cannot change their own `role`.
  - `offers/{offerId}`: owner (`candidateUid` or `uploadedByUid`) can read/create; compensation fields (`ctc`, `currency`) hidden/separated or gated by consent in `offers/{offerId}/private/compensation` (or consent subcollection/rules) so unauthorized viewers cannot read compensation directly via client Firestore SDK. (Using a subcollection `offers/{offerId}/private/compensation` or server-mediated read makes Firestore rules rock-solid for hiding compensation by default!)
  - `auditLogs/{logId}`: append-only (`allow create` only via server/admin or authenticated append; `allow update, delete: if false`).
  - `blacklist/{entryId}`: public read (`allow read: if true`), write only by `ADMIN` (or Admin SDK).
  - `fraudReports/{reportId}`: authenticated create, read by reporter or `ADMIN`, update only by `ADMIN`.
  - `storage.rules`: authenticated upload with file size limit (e.g. 5MB) and content-type check (PDF/PNG/JPEG/WEBP).
- **No Secrets in Client:** `FIREBASE_ADMIN_*` and `GEMINI_API_KEY` are server-only (no `NEXT_PUBLIC_` prefix). `.env.example` documents all variables.

## CodeRabbit Gate Focus
- Auth bypass / role self-escalation (`ADMIN` signup prevention).
- Secret leakage to client bundle.
- Input validation with Zod on all endpoints.
