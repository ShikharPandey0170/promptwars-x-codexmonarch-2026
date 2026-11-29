import { createHash } from 'node:crypto';

export const RISK_WEIGHTS = {
  FEE_OR_DEPOSIT_FLAG: 75,
  BLACKLIST_MATCH_FLOOR: 85,
  FREE_WEBMAIL_HR: 25,
  DOMAIN_COMPANY_MISMATCH: 20,
  MISSING_HR_CONTACT: 15,
  UNREALISTIC_CTC_OR_MISSING_FIELDS: 15,
  OTHER_RED_FLAG: 15,
} as const;

const FREE_WEBMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'aol.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'mail.com',
  'yandex.com',
  'zoho.com',
]);

const COMPANY_STOPWORDS = new Set([
  'inc',
  'llc',
  'ltd',
  'corp',
  'corporation',
  'pvt',
  'private',
  'limited',
  'co',
  'company',
  'technologies',
  'technology',
  'tech',
  'solutions',
  'services',
  'group',
]);

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type OfferVerdict = 'Likely Genuine' | 'Suspicious' | 'Likely Fake';

export type BlacklistMatchInput = {
  entityName?: string;
  companyName?: string;
  domain?: string | null;
  reason?: string;
};

export function isFreeWebmailDomain(domain: string): boolean {
  return FREE_WEBMAIL_DOMAINS.has(domain.toLowerCase().trim());
}

export function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function computeOfferFingerprint(input: {
  company: string;
  role: string;
  candidateName: string;
  ctc: number;
  joiningDate: string | null;
}): string {
  const canonical = [
    normalizeText(input.company),
    normalizeText(input.role),
    normalizeText(input.candidateName),
    String(Math.round(input.ctc)),
    normalizeText(input.joiningDate ?? ''),
  ].join('|');
  return createHash('sha256').update(canonical).digest('hex');
}

function signalRedFlags(redFlags: string[]): { points: number; reasons: string[] } {
  let points = 0;
  const reasons: string[] = [];
  let feeTriggered = false;

  for (const flag of redFlags) {
    const isFee = /\b(fees?|deposits?|security\s+deposit|payments?|wire\s+transfer|upi|gift\s*cards?|registration\s+charges?)\b/i.test(
      flag,
    );
    if (isFee && !feeTriggered) {
      feeTriggered = true;
      points += RISK_WEIGHTS.FEE_OR_DEPOSIT_FLAG;
      reasons.push(`Critical red flag (fee/deposit request): ${flag}`);
    } else {
      points += RISK_WEIGHTS.OTHER_RED_FLAG;
      reasons.push(`AI red flag: ${flag}`);
    }
  }
  return { points: Math.min(points, 90), reasons };
}

function signalHrEmail(hrEmail: string | null, company: string): { points: number; reasons: string[] } {
  if (!hrEmail) {
    return {
      points: RISK_WEIGHTS.MISSING_HR_CONTACT,
      reasons: ['Missing HR contact email'],
    };
  }

  const domain = hrEmail.split('@')[1]?.toLowerCase().trim() ?? '';
  if (!domain) {
    return {
      points: RISK_WEIGHTS.MISSING_HR_CONTACT,
      reasons: ['Invalid HR email domain'],
    };
  }

  if (FREE_WEBMAIL_DOMAINS.has(domain)) {
    return {
      points: RISK_WEIGHTS.FREE_WEBMAIL_HR,
      reasons: [`HR email uses free webmail domain (${domain})`],
    };
  }

  const companyTokens = normalizeText(company)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(' ')
    .filter((t) => t.length >= 3 && !COMPANY_STOPWORDS.has(t));

  const parts = domain.split('.').filter(Boolean);
  const isTwoPartPublicSuffix =
    parts.length >= 3 &&
    /^(co|com|org|net|ac|gov|edu)$/.test(parts[parts.length - 2]) &&
    parts[parts.length - 1].length === 2;
  const domainLabel = isTwoPartPublicSuffix
    ? parts[parts.length - 3]
    : parts.length >= 2
      ? parts[parts.length - 2]
      : parts[0] ?? domain;

  const matchesCompany =
    companyTokens.length === 0 ||
    companyTokens.some((tok) => domainLabel.includes(tok) || tok.includes(domainLabel));

  if (!matchesCompany) {
    return {
      points: RISK_WEIGHTS.DOMAIN_COMPANY_MISMATCH,
      reasons: [`HR email domain (${domain}) does not match company (${company})`],
    };
  }

  return { points: 0, reasons: [] };
}

function signalCompensationAndFields(input: {
  ctc: number;
  currency: string;
  location: string | null;
  hrName: string | null;
}): { points: number; reasons: string[] } {
  const issues: string[] = [];
  const curr = input.currency.trim().toUpperCase();

  if (input.ctc <= 0) issues.push('CTC is zero or missing');
  else if (curr === 'USD' && input.ctc > 1_000_000) issues.push('Unrealistic USD CTC outlier (> $1M)');
  else if (curr === 'INR' && input.ctc > 50_000_000) issues.push('Unrealistic INR CTC outlier (> 5 Cr)');

  if (!input.location) issues.push('Missing job location');
  if (!input.hrName) issues.push('Missing HR contact name');

  if (issues.length === 0) return { points: 0, reasons: [] };
  return {
    points: RISK_WEIGHTS.UNREALISTIC_CTC_OR_MISSING_FIELDS,
    reasons: [issues.join('; ')],
  };
}

function signalBlacklist(
  company: string,
  hrEmail: string | null,
  blacklistEntries: BlacklistMatchInput[],
): { floor: number; reasons: string[] } {
  const normCompany = normalizeText(company);
  const emailDomain = hrEmail?.split('@')[1]?.toLowerCase().trim() ?? '';

  for (const entry of blacklistEntries) {
    const rawName = entry.companyName ?? entry.entityName;
    const entryName = rawName ? normalizeText(rawName) : '';
    const entryDomain = entry.domain ? entry.domain.toLowerCase().trim() : '';

    const companyHit =
      Boolean(entryName) &&
      (normCompany === entryName ||
        normCompany.startsWith(`${entryName} `) ||
        normCompany.endsWith(` ${entryName}`) ||
        normCompany.includes(` ${entryName} `));
    const domainHit = entryDomain && emailDomain && emailDomain === entryDomain;

    if (companyHit || domainHit) {
      return {
        floor: RISK_WEIGHTS.BLACKLIST_MATCH_FLOOR,
        reasons: [
          `Verified blacklist match: ${rawName || entryDomain}${entry.reason ? ` (${entry.reason})` : ''}`,
        ],
      };
    }
  }

  return { floor: 0, reasons: [] };
}

export function scoreOfferRisk(input: {
  company: string;
  ctc: number;
  currency: string;
  location: string | null;
  hrName: string | null;
  hrEmail: string | null;
  redFlags: string[];
  blacklistEntries?: BlacklistMatchInput[];
}): {
  riskScore: number;
  riskLevel: RiskLevel;
  verdict: OfferVerdict;
  riskReasons: string[];
} {
  const parts = [
    signalRedFlags(input.redFlags),
    signalHrEmail(input.hrEmail, input.company),
    signalCompensationAndFields(input),
  ];

  let total = parts.reduce((sum, p) => sum + p.points, 0);
  const reasons = parts.flatMap((p) => p.reasons);

  const bl = signalBlacklist(input.company, input.hrEmail, input.blacklistEntries ?? []);
  if (bl.floor > 0) {
    total = Math.max(total, bl.floor);
    reasons.unshift(...bl.reasons);
  }

  const riskScore = Math.max(0, Math.min(100, total));
  const riskLevel: RiskLevel = riskScore >= 70 ? 'HIGH' : riskScore >= 35 ? 'MEDIUM' : 'LOW';
  const verdict: OfferVerdict =
    riskScore >= 70 ? 'Likely Fake' : riskScore >= 35 ? 'Suspicious' : 'Likely Genuine';

  if (reasons.length === 0) {
    reasons.push('No fraud signals or corporate domain mismatches detected.');
  }

  return { riskScore, riskLevel, verdict, riskReasons: reasons };
}
