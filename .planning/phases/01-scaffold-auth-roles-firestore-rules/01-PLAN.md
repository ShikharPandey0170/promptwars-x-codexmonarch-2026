---
phase: 01-scaffold-auth-roles-firestore-rules
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - package.json
  - tsconfig.json
  - next.config.ts
  - postcss.config.mjs
  - .env.example
  - .gitignore
  - src/app/layout.tsx
  - src/app/globals.css
  - src/app/page.tsx
  - src/app/dashboard/page.tsx
  - src/lib/schemas.ts
  - src/lib/firebase-client.ts
  - src/lib/firebase-admin.ts
  - src/lib/auth-server.ts
  - src/app/api/auth/register/route.ts
  - src/app/api/auth/me/route.ts
  - firestore.rules
  - storage.rules
  - firebase.json
autonomous: true
requirements:
  - AUTH-01
  - AUTH-02
  - AUTH-03
  - AUTH-04
  - AUTH-05
  - AUTH-06

must_haves:
  truths:
    - "App builds cleanly (`npm run build`) and passes `npx tsc --noEmit` with zero TypeScript errors."
    - "Users can sign up and sign in via Firebase Auth on `/` and are persisted in Firestore `users/{uid}` with validated role `CANDIDATE` or `HR` (never `ADMIN`)."
    - "Protected API routes (`/api/auth/register`, `/api/auth/me`) verify Firebase ID tokens server-side via `firebase-admin`, returning `401` on missing/invalid tokens and `403` on unauthorized roles."
    - "`/dashboard` renders a role-aware shell for authenticated users (`CANDIDATE`, `HR`, `ADMIN`) and redirects unauthenticated visitors to `/`."
    - "`firestore.rules` and `storage.rules` enforce role/ownership boundaries, prevent client-side role self-escalation to `ADMIN`, isolate compensation in `offers/{offerId}/private/compensation`, and restrict `auditLogs` to append-only writes."
    - "`.env.example` documents all required client (`NEXT_PUBLIC_*`) and server (`FIREBASE_ADMIN_*`, `GEMINI_API_KEY`) environment variables with zero secrets in client code or git."
  artifacts:
    - path: "package.json"
      provides: "Minimal Next.js + Tailwind + Firebase + Zod dependency manifest"
    - path: ".env.example"
      provides: "Documented client and server environment variable contract"
    - path: "src/lib/schemas.ts"
      provides: "Zod schemas for roles, registration payload, and user profile"
    - path: "src/lib/firebase-client.ts"
      provides: "Singleton Firebase Client SDK initialization (Auth + Firestore + Storage)"
    - path: "src/lib/firebase-admin.ts"
      provides: "Singleton Firebase Admin SDK initialization (server-only)"
    - path: "src/lib/auth-server.ts"
      provides: "Bearer ID token verification and role enforcement helper (401/403)"
    - path: "src/app/api/auth/register/route.ts"
      provides: "Server-side user profile creation restricting self-registration to CANDIDATE | HR"
    - path: "src/app/api/auth/me/route.ts"
      provides: "Authenticated current-user profile endpoint"
    - path: "src/app/page.tsx"
      provides: "Minimal landing and Firebase Auth sign-in/sign-up page"
    - path: "src/app/dashboard/page.tsx"
      provides: "Protected role-aware dashboard shell"
    - path: "firestore.rules"
      provides: "Firestore security rules for users, offers, private compensation, auditLogs, fraudReports, blacklist"
    - path: "storage.rules"
      provides: "Firebase Storage security rules enforcing auth, 5MB limit, and PDF/image MIME types"
  key_links:
    - from: "src/app/page.tsx"
      to: "/api/auth/register"
      via: "fetch with Firebase ID token in Authorization: Bearer header"
      pattern: "Authorization.*Bearer"
    - from: "src/app/dashboard/page.tsx"
      to: "/api/auth/me"
      via: "fetch with Firebase ID token to resolve role and render role-specific shell"
      pattern: "/api/auth/me"
    - from: "src/app/api/auth/me/route.ts"
      to: "src/lib/auth-server.ts"
      via: "requireAuth() verifying token via adminAuth.verifyIdToken and reading users/{uid}"
      pattern: "requireAuth"
    - from: "firestore.rules"
      to: "users/{uid}"
      via: "role lookup and self-escalation guard blocking ADMIN on client create/update"
      pattern: "role in \\['CANDIDATE', 'HR'\\]"
---

<objective>
**As a** TrustOffer user (Candidate, HR, or Admin), **I want** a secure Next.js + Tailwind + Firebase foundation with role-based authentication, server-side token verification, and strict Firestore/Storage rules, **so that** every subsequent feature builds on verified identities, least-privilege data access, and zero secret leakage.

Purpose: Establish the vertical tracer slice (AUTH-01..AUTH-06) using Ponytail minimal-code principles — smallest complete implementation, zero speculative abstractions, and minimal dependencies.
Output: Working Next.js App Router TypeScript app, Firebase Client & Admin SDK wiring, `/api/auth/register` + `/api/auth/me`, `/` auth UI + `/dashboard` role-aware shell, `firestore.rules`, `storage.rules`, and `.env.example`.
</objective>

<execution_context>
@~/.gemini/antigravity/gsd-core/workflows/execute-plan.md
@~/.gemini/antigravity/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/phases/01-scaffold-auth-roles-firestore-rules/01-CONTEXT.md
</context>

<dependency_justification>
Minimal dependency list (Ponytail rule — each dependency justified in one line):
- `next`: App Router framework providing SSR, client routing, and server-side API route handlers.
- `react`: UI rendering runtime required by Next.js App Router.
- `react-dom`: DOM bindings required by React and Next.js.
- `firebase`: Client SDK for Firebase Auth, Firestore, and Storage in browser components.
- `firebase-admin`: Server SDK for verifying Firebase ID tokens and privileged Firestore writes in API routes.
- `zod`: Runtime schema validation for all API inputs, role enums, and user profile payloads.
- `typescript` (dev): Static type-checking for Next.js App Router and server/client contracts.
- `tailwindcss` (dev): Utility-first CSS styling without external UI component library bloat.
- `@tailwindcss/postcss` (dev): PostCSS plugin required by Tailwind CSS v4 in Next.js.
- `@types/node`, `@types/react`, `@types/react-dom` (dev): Type definitions required for `tsc --noEmit` and `next build`.
</dependency_justification>

<tasks>

<task type="tracer">
  <name>Task 1: Vertical tracer slice — Next.js + Tailwind + Firebase + Zod + Auth API + Sign-in flow</name>
  <files>package.json, tsconfig.json, next.config.ts, postcss.config.mjs, .gitignore, .env.example, src/app/layout.tsx, src/app/globals.css, src/lib/schemas.ts, src/lib/firebase-client.ts, src/lib/firebase-admin.ts, src/lib/auth-server.ts, src/app/api/auth/me/route.ts, src/app/page.tsx</files>
  <action>
    1. Initialize `package.json` with scripts (`dev`, `build`, `start`, `lint`, `typecheck`: `tsc --noEmit`) and ONLY the justified dependencies (`next`, `react`, `react-dom`, `firebase`, `firebase-admin`, `zod`; devDependencies: `typescript`, `tailwindcss`, `@tailwindcss/postcss`, `@types/node`, `@types/react`, `@types/react-dom`). Run `npm install`.
    2. Create `tsconfig.json` (strict mode, `@/*` path alias to `./src/*`), `next.config.ts`, `postcss.config.mjs` (Tailwind v4 `@tailwindcss/postcss`), `.gitignore` (ignoring `.env*`, `.next/`, `node_modules/`), and `.env.example` documenting `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, and `GEMINI_API_KEY` (server-only, no `NEXT_PUBLIC_` prefix on admin or Gemini keys).
    3. Create `src/app/globals.css` (`@import "tailwindcss";`) and `src/app/layout.tsx` (TrustOffer title, clean neutral Tailwind base).
    4. Create `src/lib/schemas.ts` with Zod schemas: `RoleSchema` (`z.enum(['CANDIDATE', 'HR', 'ADMIN'])`), `SelfRegisterRoleSchema` (`z.enum(['CANDIDATE', 'HR'])`), `RegisterBodySchema` (`displayName`, `role: SelfRegisterRoleSchema`, optional `companyName` required when `role === 'HR'`), and `UserProfileSchema` (`uid`, `email`, `displayName`, `role`, `companyName?`, `createdAt`).
    5. Create `src/lib/firebase-client.ts` initializing singleton Firebase Client app (`getApps().length ? getApp() : initializeApp(...)`) and exporting `auth`, `db`, and `storage` using only `NEXT_PUBLIC_FIREBASE_*` env vars.
    6. Create `src/lib/firebase-admin.ts` (server-only; never imported in `'use client'` files) initializing singleton `firebase-admin` app with `cert({ projectId, clientEmail, privateKey: privateKey.replace(/\\n/g, '\n') })` and exporting `adminAuth` and `adminDb`.
    7. Create `src/lib/auth-server.ts` exporting `requireAuth(request, allowedRoles?)`: extracts `Authorization: Bearer <token>`, returns `401` JSON `{ error: 'Unauthorized' }` if missing/malformed or `adminAuth.verifyIdToken(token)` throws; loads `users/{uid}` from `adminDb` (returns `404` or `403` if profile missing when role check required); if `allowedRoles` is provided and user's role is not in `allowedRoles`, returns `403` JSON `{ error: 'Forbidden' }`; otherwise returns `{ uid, email, profile }`.
    8. Create `src/app/api/auth/me/route.ts` (`GET`) calling `requireAuth(request)` and returning `{ user: profile }` (200) or the `401`/`403` response.
    9. Create `src/app/page.tsx` (`'use client'`) with a clean Tailwind landing + sign-in/sign-up toggle form (email, password, displayName, role selector `CANDIDATE` | `HR`, optional `companyName` for `HR`). On sign-in, authenticate via `signInWithEmailAndPassword` and redirect to `/dashboard`. On sign-up, authenticate via `createUserWithEmailAndPassword`, get ID token, call `/api/auth/register` (implemented in Task 2), and redirect to `/dashboard`. Include a clear error banner and loading state.
  </action>
  <verify>
    <automated>npx tsc --noEmit && npm run build</automated>
  </verify>
  <done>Next.js + Tailwind + Firebase Client/Admin + Zod + `requireAuth` + `/api/auth/me` + `/` auth page compile cleanly with zero TypeScript or build errors (AUTH-01, AUTH-03, AUTH-04).</done>
</task>

<task type="auto">
  <name>Task 2: Role registration endpoint and protected role-aware `/dashboard` shell</name>
  <files>src/app/api/auth/register/route.ts, src/app/dashboard/page.tsx</files>
  <action>
    1. Create `src/app/api/auth/register/route.ts` (`POST`):
       - Verify Firebase ID token directly via `adminAuth.verifyIdToken` (extracting `Authorization: Bearer <token>`, returning `401` if missing/invalid) — note: do NOT require an existing `users/{uid}` doc yet because this endpoint creates it.
       - Parse and validate JSON body with `RegisterBodySchema` from `src/lib/schemas.ts`; return `400` with Zod error issues on invalid input (automatically rejects `ADMIN` since `SelfRegisterRoleSchema` only allows `'CANDIDATE' | 'HR'`).
       - Create `{ uid, email, displayName, role, ...(companyName ? { companyName } : {}), createdAt: new Date().toISOString() }` at `adminDb.collection('users').doc(uid)` atomically via `userRef.create(profile)`; if Firestore returns `ALREADY_EXISTS`, return `409` `{ error: 'Profile already exists' }` (unless retrying incomplete custom claim provisioning from the stored role).
    2. Create `src/app/dashboard/page.tsx` (`'use client'`):
       - Listen to `onAuthStateChanged(auth, ...)`; if unauthenticated, immediately redirect to `/`.
       - Fetch `GET /api/auth/me` with `Authorization: Bearer <idToken>` to resolve the authoritative server-verified role and profile.
       - Render a minimal, clean Tailwind shell showing user email, displayName, role badge (`CANDIDATE`, `HR`, or `ADMIN`), and a Sign Out button (`signOut(auth)` -> `/`).
       - Render role-specific placeholder panels (no dead links or fake data):
         - `CANDIDATE`: "My Offer Letters & Consent Controls" (ready for Phase 2/4).
         - `HR`: "Verify Shared Offers & Candidate Submissions" (ready for Phase 2/4).
         - `ADMIN`: "Fraud Reports & Blacklist Moderation" (ready for Phase 5).
  </action>
  <verify>
    <automated>npx tsc --noEmit && npm run build</automated>
  </verify>
  <done>`POST /api/auth/register` validates input via Zod, blocks `ADMIN` self-registration, prevents role overwrite, and `/dashboard` enforces authenticated role-aware rendering (AUTH-02, AUTH-06).</done>
</task>

<task type="auto">
  <name>Task 3: Firestore & Storage security rules and Firebase config</name>
  <files>firestore.rules, storage.rules, firebase.json</files>
  <action>
    1. Create `firestore.rules` (`rules_version = '2';`) with helper functions `isSignedIn()`, `userRole()` (reading `users/$(request.auth.uid).data.role`), `isAdmin()` (`isSignedIn() && userRole() == 'ADMIN'`), and `isOwner(uid)` (`isSignedIn() && request.auth.uid == uid`):
       - `users/{uid}`: `allow read: if isOwner(uid) || isAdmin();` `allow create: if isOwner(uid) && request.resource.data.role in ['CANDIDATE', 'HR'] && request.resource.data.uid == uid;` `allow update: if isOwner(uid) && request.resource.data.role == resource.data.role;` `allow delete: if false;` (blocks client-side `ADMIN` self-escalation).
       - `offers/{offerId}`: `allow read: if isSignedIn() && (resource.data.candidateUid == request.auth.uid || resource.data.uploadedByUid == request.auth.uid || isAdmin());` `allow create: if isSignedIn() && request.resource.data.uploadedByUid == request.auth.uid;` `allow update, delete: if false;` (mutations via server Admin SDK).
       - `offers/{offerId}/private/compensation`: `allow read: if isSignedIn() && (get(/databases/$(database)/documents/offers/$(offerId)).data.candidateUid == request.auth.uid || isAdmin() || (exists(/databases/$(database)/documents/offers/$(offerId)/consents/$(request.auth.uid)) && get(/databases/$(database)/documents/offers/$(offerId)/consents/$(request.auth.uid)).data.revoked == false && get(/databases/$(database)/documents/offers/$(offerId)/consents/$(request.auth.uid)).data.expiresAt > request.time));` `allow write: if false;` (compensation hidden by default and written only via server Admin SDK).
       - `offers/{offerId}/consents/{viewerUid}`: `allow read: if isSignedIn() && (get(/databases/$(database)/documents/offers/$(offerId)).data.candidateUid == request.auth.uid || request.auth.uid == viewerUid || isAdmin());` `allow write: if false;` (managed via server Admin SDK).
       - `auditLogs/{logId}`: `allow read: if isAdmin();` `allow create: if isSignedIn() && request.resource.data.actorUid == request.auth.uid;` `allow update, delete: if false;` (immutable append-only).
       - `fraudReports/{reportId}`: `allow read: if isSignedIn() && (resource.data.reporterUid == request.auth.uid || isAdmin());` `allow create: if isSignedIn() && request.resource.data.reporterUid == request.auth.uid;` `allow update: if isAdmin();` `allow delete: if false;`
       - `blacklist/{entryId}`: `allow read: if true;` `allow write: if isAdmin();`
    2. Create `storage.rules` (`rules_version = '2';`):
       - Allow authenticated reads/writes under `offers/{uid}/{allPaths=**}` and `evidence/{uid}/{allPaths=**}` where `request.auth != null && request.auth.uid == uid` (for writes: `request.resource.size <= 5 * 1024 * 1024` and `request.resource.contentType.matches('application/pdf|image/(png|jpeg|webp)')`). Deny all other paths by default.
    3. Create `firebase.json` referencing `firestore.rules` and `storage.rules` so rules can be validated/deployed via Firebase CLI.
  </action>
  <verify>
    <automated>npx tsc --noEmit && npm run build</automated>
  </verify>
  <done>`firestore.rules`, `storage.rules`, and `firebase.json` exist and enforce all role, ownership, anti-escalation, consent-gated compensation, and append-only audit log rules (AUTH-05).</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Browser → Next.js API (`/api/auth/*`) | Untrusted client requests; must present valid Firebase ID token in `Authorization: Bearer` header. |
| Browser → Firestore / Storage | Direct client SDK access; must be constrained by `firestore.rules` and `storage.rules` so client cannot bypass server checks. |
| Server Env → Client Bundle | `FIREBASE_ADMIN_*` and `GEMINI_API_KEY` must never be bundled into `NEXT_PUBLIC_*` or `'use client'` modules. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-01-01 | Elevation of Privilege | `POST /api/auth/register` & `firestore.rules` (`users/{uid}`) | critical | mitigate | `SelfRegisterRoleSchema` restricts self-signup to `CANDIDATE` \| `HR`; `409` on existing doc; `firestore.rules` blocks `ADMIN` creation and blocks `role` mutation on update. |
| T-01-02 | Spoofing | `src/lib/auth-server.ts` | high | mitigate | `requireAuth()` calls `adminAuth.verifyIdToken(token)` on every protected route; returns `401` if missing/invalid and `403` if role not permitted. |
| T-01-03 | Information Disclosure | `offers/{offerId}/private/compensation` | high | mitigate | Compensation isolated in `private/compensation` subcollection; `firestore.rules` denies reads unless owner, `ADMIN`, or active non-expired consent doc exists. |
| T-01-04 | Information Disclosure | `.env.example` / `src/lib/firebase-admin.ts` | high | mitigate | Admin credentials and `GEMINI_API_KEY` lack `NEXT_PUBLIC_` prefix; `firebase-admin.ts` is only imported in server route handlers/helpers. |
| T-01-05 | Tampering | `auditLogs/{logId}` | medium | mitigate | `firestore.rules` sets `allow update, delete: if false;` enforcing immutable append-only audit trail. |
| T-01-SC | Tampering | `package.json` (`npm install`) | high | mitigate | Only well-known official packages (`next`, `react`, `react-dom`, `firebase`, `firebase-admin`, `zod`, `tailwindcss`, `typescript`) installed; no unvetted third-party wrappers. |
</threat_model>

<acceptance_criteria>
1. **AUTH-01 (Scaffold & SDKs):** `package.json` contains only the minimal justified dependencies; `src/lib/firebase-client.ts` and `src/lib/firebase-admin.ts` initialize cleanly; `npx tsc --noEmit` and `npm run build` exit `0`.
2. **AUTH-02 (Auth + Roles):** Users can sign up/sign in/sign out via Firebase Auth on `/`; `POST /api/auth/register` persists `users/{uid}` with `CANDIDATE` or `HR` only; attempting to register with `role: "ADMIN"` returns `400`.
3. **AUTH-03 (Server Token Verification):** `src/lib/auth-server.ts` verifies `Authorization: Bearer <idToken>` via `adminAuth.verifyIdToken`; `GET /api/auth/me` returns `401` without/with invalid token, `403` on disallowed role, and `200` with validated user profile when authenticated.
4. **AUTH-04 (Zod & Env Contract):** `src/lib/schemas.ts` validates roles, registration input, and user profiles; `.env.example` documents all client and server env vars; `FIREBASE_ADMIN_*` and `GEMINI_API_KEY` never appear in `'use client'` files or `NEXT_PUBLIC_*` vars.
5. **AUTH-05 (Security Rules):** `firestore.rules` blocks `ADMIN` self-registration and `role` updates, isolates compensation in `offers/{offerId}/private/compensation`, enforces append-only `auditLogs` (`update, delete: if false`), and restricts `blacklist` writes to `ADMIN`; `storage.rules` enforces auth, 5MB max size, and PDF/image MIME types.
6. **AUTH-06 (UI & Protected Dashboard):** `/` renders sign-in/sign-up UI; `/dashboard` redirects unauthenticated users to `/` and renders role-specific shell for `CANDIDATE`, `HR`, and `ADMIN`.
</acceptance_criteria>

<verification>
## Verification Checklist

- [ ] `npx tsc --noEmit` passes with zero errors.
- [ ] `npm run build` succeeds with zero build or ESLint/Next errors.
- [ ] Secret-leakage check: grep `src/` for `FIREBASE_ADMIN_` and `GEMINI_API_KEY` to confirm zero occurrences in `'use client'` files and zero `NEXT_PUBLIC_` prefixes.
- [ ] Auth boundary check (code/route inspection or curl against local dev server):
  - `GET /api/auth/me` without `Authorization` header returns `401`.
  - `GET /api/auth/me` with invalid Bearer token returns `401`.
  - `POST /api/auth/register` with `role: "ADMIN"` returns `400` (rejected by `SelfRegisterRoleSchema`).
- [ ] Security rules check:
  - `firestore.rules` explicitly restricts `users/{uid}` create to `role in ['CANDIDATE', 'HR']` and update to `request.resource.data.role == resource.data.role`.
  - `firestore.rules` restricts `auditLogs` `update, delete: if false`.
  - `storage.rules` restricts size `<= 5 * 1024 * 1024` and contentType `application/pdf|image/(png|jpeg|webp)`.
</verification>

<success_criteria>
Phase 1 is complete when all 6 acceptance criteria and all verification checklist items pass, and `01-SUMMARY.md` is created.
</success_criteria>

<output>
Create `.planning/phases/01-scaffold-auth-roles-firestore-rules/01-SUMMARY.md` when done.
</output>
