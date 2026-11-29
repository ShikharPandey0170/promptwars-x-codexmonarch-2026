import { RiskBadge } from '@/components/RiskBadge';

export type AdminReport = {
  reportId: string;
  companyName: string;
  hrEmail: string | null;
  hrDomain: string | null;
  reasonCategory: string;
  description: string;
  evidenceSummary: string;
  evidenceOfferSnapshot?: {
    offerId: string;
    fileHash: string | null;
    riskScore: number | null;
    verdict: string | null;
  } | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminNotes?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
};

type AdminReportCardProps = {
  report: AdminReport;
  notes: string;
  busy: boolean;
  onNotesChange: (reportId: string, value: string) => void;
  onReview: (reportId: string, decision: 'APPROVED' | 'REJECTED') => void;
};

export function AdminReportCard({
  report,
  notes,
  busy,
  onNotesChange,
  onReview,
}: AdminReportCardProps) {
  return (
    <div className="rounded-md border border-[#E5E2D9] bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg font-semibold text-[#14171A]">{report.companyName}</h3>
          <p className="font-mono text-xs text-[#4A5056]">
            {report.reasonCategory}
            {report.hrEmail ? ` (${report.hrEmail})` : ''} {new Date(report.createdAt).toLocaleString()}
          </p>
        </div>
        <RiskBadge
          level={report.status === 'APPROVED' ? 'HIGH' : report.status === 'PENDING' ? 'MEDIUM' : 'LOW'}
          label={report.status}
        />
      </div>

      <p className="mt-3 text-sm text-[#14171A]">{report.description}</p>
      <div className="mt-3 rounded border border-[#E5E2D9] bg-[#F7F6F2] p-3 text-xs text-[#14171A]">
        <p>Evidence: {report.evidenceSummary}</p>
        {report.evidenceOfferSnapshot && (
          <p className="mt-1 font-mono text-[11px] text-[#4A5056]">
            Offer {report.evidenceOfferSnapshot.offerId}, hash{' '}
            {report.evidenceOfferSnapshot.fileHash
              ? `${report.evidenceOfferSnapshot.fileHash.slice(0, 14)}...`
              : 'N/A'}, risk {report.evidenceOfferSnapshot.riskScore ?? '—'}/100
          </p>
        )}
      </div>

      {report.status === 'PENDING' ? (
        <div className="mt-4 space-y-3">
          <label htmlFor={`notes-${report.reportId}`} className="sr-only">
            Admin notes
          </label>
          <input
            id={`notes-${report.reportId}`}
            value={notes}
            onChange={(e) => onNotesChange(report.reportId, e.target.value)}
            placeholder="Enter moderator verification notes (required)"
            className="w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => onReview(report.reportId, 'APPROVED')}
              className="rounded bg-[#9E2A2B] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#7F2122] disabled:opacity-50"
            >
              {busy ? 'Processing...' : 'Approve and blacklist'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onReview(report.reportId, 'REJECTED')}
              className="rounded border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-medium text-[#14171A] transition hover:border-[#1B365D] disabled:opacity-50"
            >
              Reject report
            </button>
          </div>
        </div>
      ) : (
        report.adminNotes && (
          <p className="mt-3 rounded border border-[#E5E2D9] bg-[#F7F6F2] px-3 py-2 text-xs text-[#14171A]">
            Moderator notes: {report.adminNotes}
            {report.reviewedAt ? ` (${new Date(report.reviewedAt).toLocaleString()})` : ''}
          </p>
        )
      )}
    </div>
  );
}
