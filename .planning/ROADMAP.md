# Roadmap: TrustOffer

## Phases

- [ ] **Phase 1: Scaffold + Auth + Roles + Firestore Rules** — Next.js App Router + Tailwind + Firebase Auth/Firestore/Storage setup, role-based access (`CANDIDATE`, `HR`, `ADMIN`), server-side token verification, Zod schemas, security rules, `.env.example`, and auth/dashboard shell.
- [ ] **Phase 2: Upload + Gemini Extraction** — File upload to Storage with limits + rate limiting, server-side `gemini-2.5-flash` extraction with strict JSON schema + Zod, editable confirmation form.
- [ ] **Phase 3: Risk Scoring + Duplicate Detection** — Explainable 0–100 risk score (pure signal functions + config weights), SHA-256 exact & normalized-field near-duplicate detection, verification badge.
- [ ] **Phase 4: Consent Sharing + Audit Log** — Default-hidden compensation, candidate grant/revoke with expiry, dual enforcement (Firestore rules + server routes), immutable append-only audit log.
- [ ] **Phase 5: Fraud Reports + Admin Review + Blacklist** — Fraud reporting with mandatory evidence upload, admin review workflow, verified-only public blacklist feeding risk score.
- [ ] **Phase 6: Seed Data, Polish, Deploy, README** — Seed script (3 users, 3 offers, 1 blacklisted company), end-to-end <3 min demo polish, README, deployment config.

## Phase Details

### Phase 1: Scaffold + Auth + Roles + Firestore Rules
**Goal**: Establish the Next.js TypeScript + Tailwind + Firebase foundation with authenticated, role-enforced access (`CANDIDATE`, `HR`, `ADMIN`), server-side auth verification, Zod input validation, and Firestore/Storage security rules.
**Depends on**: Nothing (first phase)
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06
**Mode**: mvp
**Success Criteria** (what must be TRUE):
  1. App builds and runs locally (`npm run build` / `npm run dev`) with zero TypeScript errors.
  2. Users can sign up and sign in via Firebase Auth and are assigned a validated role (`CANDIDATE`, `HR`, or `ADMIN`) persisted in Firestore `users/{uid}`.
  3. Protected API routes (e.g., `/api/auth/me` or `/api/auth/profile`) verify Firebase ID tokens server-side via Firebase Admin SDK and reject unauthenticated/invalid requests with `401` and unauthorized roles with `403`.
  4. `firestore.rules` and `storage.rules` enforce role/ownership boundaries, hide compensation fields by default, and restrict `auditLogs` to append-only writes.
  5. `.env.example` documents all required client and server environment variables with zero secrets committed or exposed to client bundles.
