# Phase 1 Summary: Scaffold + Auth + Roles + Firestore Rules

## Completed
- **AUTH-01 (PASS):** Next.js 15 App Router (TypeScript) + Tailwind v4 + Firebase Client/Admin SDKs (`src/lib/firebase-client.ts`, `src/lib/firebase-admin.ts`) with lazy initialization so builds pass without `.env.local`.
- **AUTH-02 (PASS):** Sign-in / sign-up UI (`src/app/page.tsx`) + `POST /api/auth/register` (`src/app/api/auth/register/route.ts`) with atomic `userRef.create()`, `SelfRegisterRoleSchema` (`CANDIDATE` | `HR`), custom claim `setCustomUserClaims(uid, { role })`, and client `getIdToken(true)` refresh. `scripts/seed-admin.ts` provisions `ADMIN` from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` with provider verification.
- **AUTH-03 (PASS):** `requireAuth()` (`src/lib/auth-server.ts`) verifies `Authorization: Bearer <token>` with `verifyIdToken(token, true)`, checks `users/{uid}`, and returns `401` / `403`. `GET /api/auth/me` exposes authenticated profile.
- **AUTH-04 (PASS):** Zod schemas in `src/lib/schemas.ts`, `.env.example` & `README.md` documented, zero server secrets in client code.
- **AUTH-05 (PASS):** `firestore.rules` (using `request.auth.token.role`, blocking `ADMIN` self-signup and `uid`/`role` mutation, isolating `offers/{offerId}/private/compensation`, append-only `auditLogs`) and `storage.rules` (owner-only 5MB PDF/image uploads).
- **AUTH-06 (PASS):** `/dashboard` (`src/app/dashboard/page.tsx`) redirects unauthenticated users to `/` and renders role-specific panels.

## Verification
- `npx tsc --noEmit`: PASS (0 errors)
- `npm run build`: PASS (0 errors)
- CodeRabbit CLI review: 0 major/critical issues remaining after remediation.
- Firebase emulator rules test: Not run (`firebase` CLI not installed in environment).
