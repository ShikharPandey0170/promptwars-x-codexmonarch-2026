/** Shared domain types for offers, compensation, consent grants, fraud reports, blacklist, and audit logs. */

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type DuplicateStatus = 'UNIQUE' | 'EXACT_FILE_MATCH' | 'FIELD_FINGERPRINT_MATCH';
export type ReportStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type OfferSummary = {
  offerId: string;
  company: string;
  role: string;
  candidateName?: string;
  location: string | null;
  status: string;
  riskScore?: number;
  riskLevel?: RiskLevel;
  verdict?: string;
  duplicateStatus?: DuplicateStatus;
  createdAt: string;
};

export type OfferDetail = OfferSummary & {
  hrName?: string | null;
  hrEmail?: string | null;
  fileName?: string | null;
  fileHash?: string | null;
  fingerprint?: string | null;
  riskReasons?: string[];
  duplicateOfferIds?: string[];
};

export type CompensationRecord = {
  ctc: number;
  currency: string;
  joiningDate: string | null;
};

export type ConsentGrant = {
  grantId: string;
  recipientEmail: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
};

export type FraudReportRecord = {
  reportId: string;
  offerId?: string | null;
  companyName: string;
  hrEmail: string | null;
  hrDomain?: string | null;
  reasonCategory: string;
  description: string;
  evidenceSummary: string;
  evidenceOfferSnapshot?: {
    offerId: string;
    fileHash: string | null;
    riskScore: number | null;
    verdict: string | null;
  } | null;
  status: ReportStatus;
  adminNotes?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
};

export type BlacklistEntry = {
  entryId: string;
  companyName: string;
  domain: string | null;
  reason: string;
  evidenceCount: number;
  updatedAt: string;
};

export type AuditLogEntry = {
  logId: string;
  action: string;
  actorRole?: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
};
