export type OfferFormState = {
  company: string;
  role: string;
  candidateName: string;
  ctc: string;
  currency: string;
  joiningDate: string;
  hrName: string;
  hrEmail: string;
  location: string;
  redFlags: string[];
};

type OfferConfirmFormProps = {
  form: OfferFormState;
  fileHash: string | null;
  fileName: string | null;
  saving: boolean;
  onChange: (next: OfferFormState) => void;
  onSubmit: (e: React.FormEvent) => void;
};

export function OfferConfirmForm({
  form,
  fileHash,
  fileName,
  saving,
  onChange,
  onSubmit,
}: OfferConfirmFormProps) {
  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-12">
      <aside className="space-y-4 lg:col-span-4">
        <div className="rounded-md border border-[#E5E2D9] bg-white p-5">
          <h2 className="font-serif text-base font-semibold text-[#14171A]">Document integrity</h2>
          <dl className="mt-3 space-y-2 text-xs">
            <div>
              <dt className="text-[#4A5056]">File SHA-256</dt>
              <dd className="mt-0.5 break-all font-mono text-[#14171A]">
                {fileHash ?? 'Manual entry (no file hash)'}
              </dd>
            </div>
            <div>
              <dt className="text-[#4A5056]">Source file</dt>
              <dd className="mt-0.5 truncate font-medium text-[#14171A]">
                {fileName ?? 'None'}
              </dd>
            </div>
          </dl>
        </div>

        <div
          className={`rounded-md border p-5 ${
            form.redFlags.length > 0
              ? 'border-[#B45309]/40 bg-[#B45309]/5'
              : 'border-[#16423C]/30 bg-[#16423C]/5'
          }`}
        >
          <h2
            className={`font-serif text-base font-semibold ${
              form.redFlags.length > 0 ? 'text-[#B45309]' : 'text-[#16423C]'
            }`}
          >
            {form.redFlags.length > 0
              ? `Extracted red flags (${form.redFlags.length})`
              : 'No immediate AI red flags'}
          </h2>
          {form.redFlags.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-[#14171A]">
              {form.redFlags.map((flag, i) => (
                <li key={`${i}-${flag.slice(0, 20)}`}>{flag}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-xs text-[#4A5056]">
              Full domain, duplicate, and blacklist checks run when you save.
            </p>
          )}
        </div>
      </aside>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-md border border-[#E5E2D9] bg-white p-6 lg:col-span-8"
      >
        <h2 className="font-serif text-lg font-semibold text-[#14171A]">
          Confirm extracted offer fields
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="company" className="block text-xs font-medium text-[#14171A]">Company *</label>
            <input
              id="company"
              required
              value={form.company}
              onChange={(e) => onChange({ ...form, company: e.target.value })}
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="role" className="block text-xs font-medium text-[#14171A]">Role *</label>
            <input
              id="role"
              required
              value={form.role}
              onChange={(e) => onChange({ ...form, role: e.target.value })}
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="candidateName" className="block text-xs font-medium text-[#14171A]">Candidate name *</label>
            <input
              id="candidateName"
              required
              value={form.candidateName}
              onChange={(e) => onChange({ ...form, candidateName: e.target.value })}
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="location" className="block text-xs font-medium text-[#14171A]">Location</label>
            <input
              id="location"
              value={form.location}
              onChange={(e) => onChange({ ...form, location: e.target.value })}
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ctc" className="block text-xs font-medium text-[#14171A]">Annual CTC *</label>
            <input
              id="ctc"
              type="number"
              min="0"
              step="any"
              required
              value={form.ctc}
              onChange={(e) => onChange({ ...form, ctc: e.target.value })}
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 font-mono text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="currency" className="block text-xs font-medium text-[#14171A]">Currency *</label>
            <input
              id="currency"
              required
              value={form.currency}
              onChange={(e) => onChange({ ...form, currency: e.target.value })}
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 font-mono text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="joiningDate" className="block text-xs font-medium text-[#14171A]">Joining date</label>
            <input
              id="joiningDate"
              type="date"
              value={form.joiningDate}
              onChange={(e) => onChange({ ...form, joiningDate: e.target.value })}
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 font-mono text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="hrName" className="block text-xs font-medium text-[#14171A]">HR name</label>
            <input
              id="hrName"
              value={form.hrName}
              onChange={(e) => onChange({ ...form, hrName: e.target.value })}
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="hrEmail" className="block text-xs font-medium text-[#14171A]">HR email</label>
            <input
              id="hrEmail"
              type="email"
              value={form.hrEmail}
              onChange={(e) => onChange({ ...form, hrEmail: e.target.value })}
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
        </div>

        <p className="rounded border border-[#E5E2D9] bg-[#F7F6F2] px-3.5 py-2 text-xs text-[#4A5056]">
          AI extraction assists verification — it does not independently confirm employer identity.
        </p>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded bg-[#16423C] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#11332E] disabled:opacity-50"
        >
          {saving ? 'Scoring and saving offer...' : 'Save verified offer'}
        </button>
      </form>
    </div>
  );
}
