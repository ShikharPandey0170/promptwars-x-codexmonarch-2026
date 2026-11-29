# Phase 3 Summary: Risk Scoring + Duplicate Detection

## Completed
- **RISK-01 (PASS):** `src/lib/risk-engine.ts` implements pure signal functions with `RISK_WEIGHTS` config: Gemini redFlags (`FEE_OR_DEPOSIT_FLAG: 75`), free webmail HR domain (`+25`), domain-company mismatch (`+20`), missing HR contact (`+15`), unrealistic CTC/missing fields (`+15`), and `blacklist` floor (`>= 85`).
- **RISK-02 (PASS):** `POST /api/offers` computes and stores `riskScore`, `riskLevel` (`LOW` | `MEDIUM` | `HIGH`), `verdict` (`Likely Genuine` | `Suspicious` | `Likely Fake`), `riskReasons[]`, and appends `RISK_SCORED` to `auditLogs`.
- **DUP-01 (PASS):** Computes SHA-256 `fingerprint` from normalized `(company, role, candidateName, round(ctc), joiningDate || "")`, queries `offers` by `fileHash` and `fingerprint`, sets `duplicateStatus` (`UNIQUE` | `EXACT_FILE_MATCH` | `FIELD_FINGERPRINT_MATCH`) and `duplicateOfferIds` (no cross-user PII/compensation leaked), and logs `DUPLICATE_DETECTED` when matched.
- **UI-01 (PASS):** `impeccable`-styled `/dashboard/offers` and `/dashboard/offers/[id]` (via `GET /api/offers/[id]`) with Risk Score bar, itemized `riskReasons`, duplicate alert banner, metadata, and owner/consent-gated Private Compensation card.
