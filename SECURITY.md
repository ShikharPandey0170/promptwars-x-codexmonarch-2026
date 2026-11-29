# TrustOffer — Security Architecture

## Threat Model & Controls

| Threat | Control | Implementation |
|---|---|---|
| Privilege escalation (`ADMIN` self-signup) | `SelfRegisterRoleSchema` restricts self-registration to `CANDIDATE` / `HR`; `ADMIN` claims are provisioned server-side only | `src/lib/schemas.ts`, `src/app/api/auth/register/route.ts` |
| Unauthorized compensation access | Subcollection isolation (`offers/{offerId}/private/compensation`) + `findActiveConsent` (case-insensitive email, expiration, revocation) | `firestore.rules`, `src/lib/consent-utils.ts`, `src/app/api/offers/[id]/route.ts` |
| Unauthenticated / forged API calls | Every protected route verifies Firebase ID tokens via Admin SDK `verifyIdToken` and checks role claims | `src/lib/auth-server.ts` |
| Malicious file uploads / polyglots | 5 MB streaming body cap, MIME allowlist (`PDF`, `PNG`, `JPEG`, `WEBP`), and magic-byte header verification | `src/lib/upload-validation.ts`, `src/app/api/offers/extract/route.ts` |
| Prompt injection via offer documents | Document bytes treated as untrusted data; structured `responseSchema`, `temperature: 0`, `MAX_TOKENS` guard, and control-char sanitization | `src/lib/gemini.ts` |
| API abuse / rate-limit bypass | Sliding-window rate limiter with LRU refresh and fail-closed `MAX_WINDOWS = 1000` capacity guard | `src/lib/rate-limit.ts` |
| Reporter PII leakage | Public `/api/blacklist` projects only public entity fields and strips `addedByUid` / `sourceReportIds` | `src/app/api/blacklist/route.ts` |
| Audit tampering | Critical actions (`OFFER_UPLOADED`, `CONSENT_GRANTED`, `CONSENT_REVOKED`, `COMPENSATION_ACCESSED`, `FRAUD_REPORT_REVIEWED`, `BLACKLIST_UPDATED`) write append-only records to `auditLogs` | `firestore.rules`, `src/app/api/**` |
