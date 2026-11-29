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

  async function handleExtract() {
    if (!file || !user) return;
    const gen = ++draftGenRef.current;
    setError(null);
    setExtracting(true);

    try {
      const token = await user.getIdToken();
      const body = new FormData();
      body.append('file', file);

      const res = await fetch('/api/offers/extract', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
      });

      const data = await res.json().catch(() => ({}));
      if (gen !== draftGenRef.current) return;

      if (data.fileHash) setFileHash(data.fileHash);
      setFileMeta({
        fileName: data.fileName ?? file.name,
        mimeType: data.mimeType ?? file.type,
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

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Upload Offer Letter</h1>
          <p className="mt-1 text-sm text-slate-600">
            Hash, extract structured terms with Gemini 2.5 Flash, and confirm before saving.
          </p>
        </div>
        <Link
          href="/dashboard/offers"
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          View My Offers →
        </Link>
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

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
        className={`rounded-2xl border-2 border-dashed bg-white p-6 transition ${
          dragging ? 'border-[#3730A3] bg-indigo-50/40' : 'border-slate-300'
        }`}
      >
        <div className="flex flex-col items-center justify-center text-center sm:py-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </span>
          <label htmlFor="offerFile" className="mt-3 cursor-pointer text-sm font-semibold text-[#0F172A]">
            Drop your offer letter here, or <span className="text-[#3730A3] underline underline-offset-4">browse</span>
          </label>
          <input
            id="offerFile"
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {['PDF', 'PNG', 'JPEG', 'WEBP', 'MAX 5MB'].map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {previewUrl && file && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between text-xs text-slate-600">
              <span className="font-semibold text-[#0F172A]">{file.name}</span>
              <span className="font-mono tabular-nums">{Math.round(file.size / 1024)} KB</span>
            </div>
            {file.type === 'application/pdf' ? (
              <iframe src={previewUrl} title="Offer PDF Preview" className="h-64 w-full rounded-lg border border-slate-200 bg-white" />
            ) : (
              <img src={previewUrl} alt="Offer preview" className="mx-auto max-h-64 rounded-lg border border-slate-200 object-contain" />
            )}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={!file || extracting}
            onClick={handleExtract}
            className="rounded-lg bg-[#3730A3] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-900 disabled:opacity-50"
          >
            {extracting ? 'Analyzing Document...' : 'Extract with Gemini AI'}
          </button>
          <button
            type="button"
            onClick={() => {
              draftGenRef.current += 1;
              setExtracting(false);
              setShowForm(true);
              setError(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Enter Manually
          </button>
        </div>

        {extracting && (
          <div className="mt-5 flex items-center justify-center gap-3 text-xs font-medium text-[#3730A3]">
            <span className="h-2 w-2 animate-ping rounded-full bg-[#3730A3]" />
            <span>Computing SHA-256 hash · Running Gemini 2.5 Flash structured extraction...</span>
          </div>
        )}
      </section>

      {showForm && (
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-[#0F172A]">Document Integrity</h2>
              <dl className="mt-3 space-y-2 text-xs">
                <div>
                  <dt className="text-slate-500">File SHA-256</dt>
                  <dd className="mt-0.5 break-all font-mono text-slate-800">
                    {fileHash ?? 'Manual entry (no file hash)'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Source File</dt>
                  <dd className="mt-0.5 truncate font-medium text-slate-800">
                    {fileMeta.fileName ?? 'None'}
                  </dd>
                </div>
              </dl>
            </div>

            <div
              className={`rounded-xl border p-5 shadow-xs ${
                form.redFlags.length > 0
                  ? 'border-amber-200 bg-amber-50'
                  : 'border-emerald-200 bg-emerald-50'
              }`}
            >
              <h2
                className={`text-sm font-semibold ${
                  form.redFlags.length > 0 ? 'text-amber-900' : 'text-emerald-900'
                }`}
              >
                {form.redFlags.length > 0
                  ? `AI Red Flags (${form.redFlags.length})`
                  : 'No Immediate AI Red Flags'}
              </h2>
              {form.redFlags.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-amber-900">
                  {form.redFlags.map((flag, i) => (
                    <li key={`${i}-${flag.slice(0, 20)}`}>{flag}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-xs text-emerald-800">
                  Full domain, duplicate, and blacklist scoring runs automatically on Save.
                </p>
              )}
            </div>
          </aside>

          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-8"
          >
            <h2 className="text-lg font-semibold text-[#0F172A]">Confirm Extracted Offer Fields</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="company" className="block text-xs font-semibold text-slate-700">Company *</label>
                <input
                  id="company"
                  required
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="role" className="block text-xs font-semibold text-slate-700">Role *</label>
                <input
                  id="role"
                  required
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="candidateName" className="block text-xs font-semibold text-slate-700">Candidate Name *</label>
                <input
                  id="candidateName"
                  required
                  value={form.candidateName}
                  onChange={(e) => setForm({ ...form, candidateName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="location" className="block text-xs font-semibold text-slate-700">Location</label>
                <input
                  id="location"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="ctc" className="block text-xs font-semibold text-slate-700">Annual CTC *</label>
                <input
                  id="ctc"
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={form.ctc}
                  onChange={(e) => setForm({ ...form, ctc: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#3730A3] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="currency" className="block text-xs font-semibold text-slate-700">Currency *</label>
                <input
                  id="currency"
                  required
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#3730A3] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="joiningDate" className="block text-xs font-semibold text-slate-700">Joining Date</label>
                <input
                  id="joiningDate"
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#3730A3] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="hrName" className="block text-xs font-semibold text-slate-700">HR Name</label>
                <input
                  id="hrName"
                  value={form.hrName}
                  onChange={(e) => setForm({ ...form, hrName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="hrEmail" className="block text-xs font-semibold text-slate-700">HR Email</label>
                <input
                  id="hrEmail"
                  type="email"
                  value={form.hrEmail}
                  onChange={(e) => setForm({ ...form, hrEmail: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-50"
            >
              {saving ? 'Scoring & Saving Offer...' : 'Confirm, Score & Save Offer'}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
