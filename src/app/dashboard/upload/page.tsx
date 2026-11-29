'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';

type FormState = {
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

const EMPTY_FORM: FormState = {
  company: '',
  role: '',
  candidateName: '',
  ctc: '',
  currency: 'USD',
  joiningDate: '',
  hrName: '',
  hrEmail: '',
  location: '',
  redFlags: [],
};

function buildSamplePdf(fileName: string, lines: string[]): File {
  const escaped = lines.map((l) => l.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'));
  const streamBody = [
    'BT',
    '/F1 11 Tf',
    '40 740 Td',
    '16 TL',
    ...escaped.map((line, i) => (i === 0 ? `(${line}) Tj` : `T* (${line}) Tj`)),
    'ET',
  ].join('\n');

  const objs = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objs) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new File([pdf], fileName, { type: 'application/pdf' });
}

export default function UploadOfferPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileHash, setFileHash] = useState<string | null>(null);
  const [fileMeta, setFileMeta] = useState<{ fileName: string | null; mimeType: string | null }>({
    fileName: null,
    mimeType: null,
  });
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const draftGenRef = useRef(0);
  const lastUidRef = useRef<string | null>(null);

  function resetDraft() {
    draftGenRef.current += 1;
    setFileHash(null);
    setFileMeta({ fileName: null, mimeType: null });
    setForm(EMPTY_FORM);
    setShowForm(false);
    setExtracting(false);
    setSaving(false);
    setError(null);
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(getClientAuth(), (u) => {
      if (!u) {
        router.replace('/');
        return;
      }
      if (lastUidRef.current && lastUidRef.current !== u.uid) {
        setFile(null);
        resetDraft();
      }
      lastUidRef.current = u.uid;
      setUser(u);
    });
    return () => {
      draftGenRef.current += 1;
      unsub();
    };
  }, [router]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function selectFile(nextFile: File | null) {
    setFile(nextFile);
    resetDraft();
  }

  async function runExtractionFor(targetFile: File) {
    if (!user) return;
    const gen = ++draftGenRef.current;
    setError(null);
    setExtracting(true);

    try {
      const token = await user.getIdToken();
      const body = new FormData();
      body.append('file', targetFile);

      const res = await fetch('/api/offers/extract', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
      });

      const data = await res.json().catch(() => ({}));
      if (gen !== draftGenRef.current) return;

      if (data.fileHash) setFileHash(data.fileHash);
      setFileMeta({
        fileName: data.fileName ?? targetFile.name,
        mimeType: data.mimeType ?? targetFile.type,
      });

      if (!res.ok) {
        setShowForm(true);
        throw new Error(data.error || 'Extraction failed. Please enter details manually.');
      }

      const ext = data.extracted ?? {};
      setForm({
        company: ext.company ?? '',
        role: ext.role ?? '',
        candidateName: ext.candidateName ?? '',
        ctc: ext.ctc !== null && ext.ctc !== undefined ? String(ext.ctc) : '',
        currency: ext.currency ?? 'USD',
        joiningDate: ext.joiningDate ?? '',
        hrName: ext.hrName ?? '',
        hrEmail: ext.hrEmail ?? '',
        location: ext.location ?? '',
        redFlags: Array.isArray(ext.redFlags) ? ext.redFlags : [],
      });
      setShowForm(true);
    } catch (err) {
      if (gen === draftGenRef.current) {
        setError(err instanceof Error ? err.message : 'Extraction failed');
      }
    } finally {
      if (gen === draftGenRef.current) {
        setExtracting(false);
      }
    }
  }

  async function handleExtract() {
    if (!file) return;
    await runExtractionFor(file);
  }

  async function handleSampleTest(kind: 'genuine' | 'scam') {
    const sample =
      kind === 'genuine'
        ? buildSamplePdf('stripe-sample-offer.pdf', [
            'OFFER OF EMPLOYMENT - STRIPE INC.',
            'Candidate: Aarav Mehta',
            'Role: Software Engineer',
            'Location: Bengaluru / Remote',
            'Annual Compensation (CTC): 145000 USD',
            'Joining Date: 2026-07-01',
            'HR Contact: Priya Nair (priya.nair@stripe.com)',
          ])
        : buildSamplePdf('apex-scam-sample-offer.pdf', [
            'URGENT OFFER LETTER - APEX GLOBAL SOLUTIONS',
            'Candidate: Aarav Mehta',
            'Role: Cloud Associate',
            'Location: Mumbai',
            'Annual Compensation (CTC): 2400000 INR',
            'Joining Date: 2026-06-15',
            'HR Contact: Rahul Sharma (hr.apex.careers@gmail.com)',
            'IMPORTANT: You must pay INR 4500 refundable laptop security deposit via UPI within 24 hours.',
          ]);
    selectFile(sample);
    await runExtractionFor(sample);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const gen = draftGenRef.current;
    setError(null);
    setSaving(true);

    try {
      const numericCtc = Number(form.ctc);
      if (!Number.isFinite(numericCtc) || numericCtc < 0) {
        throw new Error('CTC must be a valid non-negative number');
      }

      const token = await user.getIdToken();
      const res = await fetch('/api/offers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          company: form.company,
          role: form.role,
          candidateName: form.candidateName,
          ctc: numericCtc,
          currency: form.currency,
          joiningDate: form.joiningDate || null,
          hrName: form.hrName || null,
          hrEmail: form.hrEmail || null,
          location: form.location || null,
          redFlags: form.redFlags,
          fileHash,
          fileName: fileMeta.fileName,
          mimeType: fileMeta.mimeType,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (gen !== draftGenRef.current) return;
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save offer');
      }

      router.push('/dashboard/offers');
    } catch (err) {
      if (gen === draftGenRef.current) {
        setError(err instanceof Error ? err.message : 'Save failed');
      }
    } finally {
      if (gen === draftGenRef.current) {
        setSaving(false);
      }
    }
  }

  const currentStep = showForm ? 3 : extracting || file ? 2 : 1;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2D9] pb-5">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-[-0.02em] text-[#14171A]">
            Upload offer letter
          </h1>
          <p className="mt-1 text-sm text-[#4A5056]">
            Compute a SHA-256 hash, extract terms with Gemini 2.5 Flash, and review before saving.
          </p>
        </div>
        <Link
          href="/dashboard/offers"
          className="rounded border border-[#D4CFC4] bg-white px-3.5 py-2 text-xs font-medium text-[#14171A] hover:border-[#1B365D]"
        >
          View offer ledger
        </Link>
      </div>

      {/* 3-Step Intake Progress */}
      <ol className="mb-6 grid gap-2 rounded-md border border-[#E5E2D9] bg-white p-3 sm:grid-cols-3">
        {[
          { step: 1, label: '1. Upload document' },
          { step: 2, label: '2. AI extraction & red-flag scan' },
          { step: 3, label: '3. Seal & verify' },
        ].map((item) => {
          const done = currentStep > item.step;
          const active = currentStep === item.step;
          return (
            <li
              key={item.step}
              className={`flex items-center gap-2 rounded px-3 py-2 text-xs font-medium ${
                active
                  ? 'bg-[#1B365D] text-white'
                  : done
                    ? 'bg-[#16423C]/10 text-[#16423C]'
                    : 'bg-[#F7F6F2] text-[#4A5056]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  active ? 'bg-white' : done ? 'bg-[#16423C]' : 'bg-[#D4CFC4]'
                }`}
              />
              <span>{item.label}</span>
            </li>
          );
        })}
      </ol>

      {error && (
        <div role="alert" className="mb-6 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
          {error}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E5E2D9] bg-white px-4 py-3">
        <span className="text-xs font-medium text-[#4A5056]">
          Judge quick test (synthesizes an in-memory PDF and runs live extraction):
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={extracting}
            onClick={() => handleSampleTest('genuine')}
            className="rounded border border-[#16423C]/40 bg-[#16423C]/10 px-3 py-1.5 text-xs font-medium text-[#16423C] transition hover:bg-[#16423C]/20 disabled:opacity-50"
          >
            Test with sample genuine offer
          </button>
          <button
            type="button"
            disabled={extracting}
            onClick={() => handleSampleTest('scam')}
            className="rounded border border-[#9E2A2B]/40 bg-[#9E2A2B]/10 px-3 py-1.5 text-xs font-medium text-[#9E2A2B] transition hover:bg-[#9E2A2B]/20 disabled:opacity-50"
          >
            Test with sample scam offer
          </button>
        </div>
      </div>

      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files?.[0] ?? null;
          if (dropped) selectFile(dropped);
        }}
        className={`rounded-md border border-dashed bg-white p-6 transition ${
          dragging ? 'border-[#1B365D] bg-[#F7F6F2]' : 'border-[#CFCAC0]'
        }`}
      >
        <div className="flex flex-col items-center justify-center text-center sm:py-4">
          <label htmlFor="offerFile" className="cursor-pointer text-sm font-medium text-[#14171A]">
            Drop your offer letter here, or{' '}
            <span className="text-[#1B365D] underline underline-offset-4">choose a file</span>
          </label>
          <input
            id="offerFile"
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
          <p className="mt-2 font-mono text-xs text-[#4A5056]">
            Accepted formats: PDF, PNG, JPEG, WEBP up to 5 MB
          </p>
        </div>

        {previewUrl && file && (
          <div className="mt-6 rounded border border-[#E5E2D9] bg-[#F7F6F2] p-4">
            <div className="mb-3 flex items-center justify-between text-xs text-[#4A5056]">
              <span className="font-medium text-[#14171A]">{file.name}</span>
              <span className="font-mono tabular-nums">{Math.round(file.size / 1024)} KB</span>
            </div>
            {file.type === 'application/pdf' ? (
              <iframe src={previewUrl} title="Offer PDF preview" className="h-64 w-full rounded border border-[#E5E2D9] bg-white" />
            ) : (
              <img src={previewUrl} alt="Offer preview" className="mx-auto max-h-64 rounded border border-[#E5E2D9] object-contain" />
            )}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={!file || extracting}
            onClick={handleExtract}
            className="rounded bg-[#1B365D] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#142947] disabled:opacity-50"
          >
            {extracting ? 'Extracting terms...' : 'Extract terms with Gemini'}
          </button>
          <button
            type="button"
            onClick={() => {
              draftGenRef.current += 1;
              setExtracting(false);
              setShowForm(true);
              setError(null);
            }}
            className="rounded border border-[#D4CFC4] bg-white px-4 py-2.5 text-sm font-medium text-[#14171A] hover:border-[#1B365D]"
          >
            Enter manually
          </button>
        </div>

        {extracting && (
          <p className="mt-4 text-center font-mono text-xs text-[#1B365D]">
            Computing SHA-256 hash and parsing offer fields with Gemini 2.5 Flash...
          </p>
        )}
      </section>

      {showForm && (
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
                    {fileMeta.fileName ?? 'None'}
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
            onSubmit={handleSave}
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
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="role" className="block text-xs font-medium text-[#14171A]">Role *</label>
                <input
                  id="role"
                  required
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="candidateName" className="block text-xs font-medium text-[#14171A]">Candidate name *</label>
                <input
                  id="candidateName"
                  required
                  value={form.candidateName}
                  onChange={(e) => setForm({ ...form, candidateName: e.target.value })}
                  className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="location" className="block text-xs font-medium text-[#14171A]">Location</label>
                <input
                  id="location"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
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
                  onChange={(e) => setForm({ ...form, ctc: e.target.value })}
                  className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 font-mono text-sm focus:border-[#1B365D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="currency" className="block text-xs font-medium text-[#14171A]">Currency *</label>
                <input
                  id="currency"
                  required
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 font-mono text-sm focus:border-[#1B365D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="joiningDate" className="block text-xs font-medium text-[#14171A]">Joining date</label>
                <input
                  id="joiningDate"
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                  className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 font-mono text-sm focus:border-[#1B365D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="hrName" className="block text-xs font-medium text-[#14171A]">HR name</label>
                <input
                  id="hrName"
                  value={form.hrName}
                  onChange={(e) => setForm({ ...form, hrName: e.target.value })}
                  className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="hrEmail" className="block text-xs font-medium text-[#14171A]">HR email</label>
                <input
                  id="hrEmail"
                  type="email"
                  value={form.hrEmail}
                  onChange={(e) => setForm({ ...form, hrEmail: e.target.value })}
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
      )}
    </main>
  );
}
