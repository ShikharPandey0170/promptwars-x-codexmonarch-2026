# TrustOffer — Secure Recruitment Offer Verification Platform

Built with Next.js (App Router, TypeScript), Tailwind CSS, Firebase (Auth, Firestore, Storage), Gemini API (`gemini-2.5-flash` server-side), and Zod.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables:
   Copy `.env.example` to `.env.local` and fill in your Firebase Client, Firebase Admin, Gemini API, and Admin seed credentials.
   > **Security note:** Never prefix `FIREBASE_ADMIN_*`, `GEMINI_API_KEY`, or `SEED_ADMIN_*` with `NEXT_PUBLIC_`.

3. Bootstrap the platform `ADMIN` user (server-side only, sets `users/{uid}` and custom claim `{ role: 'ADMIN' }`):
   ```bash
   npx tsx --env-file=.env.local scripts/seed-admin.ts
   ```

4. Run locally:
   ```bash
   npm run dev
   ```

5. Deploy security rules (via Firebase CLI):
   ```bash
   firebase deploy --only firestore:rules,storage
   ```
