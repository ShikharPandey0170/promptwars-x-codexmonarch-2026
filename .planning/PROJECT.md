# TrustOffer — Secure Recruitment Offer Verification Platform

## What This Is
A secure, consent-based recruitment offer verification platform for candidates, HR professionals, and platform/company admins. Built for PromptWars 2026 solo hackathon.

## Core Value
Detect fake or duplicate offer letters, enable consent-based sharing of verified compensation details, and maintain a transparent, accountable ecosystem via fraud reporting and an evidence-backed blacklist.

## Constraints (Non-Negotiable Stack)
- **Framework:** Next.js (App Router, TypeScript)
- **Styling:** Tailwind CSS
- **Backend / Auth / DB / Storage:** Firebase Auth + Firestore + Firebase Storage
- **AI Extraction:** Gemini API (`gemini-2.5-flash`) via server-side route handlers only (API key never reaches client)
- **Validation:** Zod for all input/output validation
- **Engineering Style:** Ponytail minimal implementation — smallest complete solution, no premature abstractions, prefer native primitives and existing Firebase/Next features over new dependencies.
- **Quality Gate:** CodeRabbit review before any phase completion/commit.
