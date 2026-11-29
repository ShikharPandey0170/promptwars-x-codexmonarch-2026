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
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save offer');
      }

      router.push('/dashboard/offers');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Upload Offer Letter</h1>
          <p className="text-sm text-slate-600">
            Upload a PDF or image (max 5MB) to extract fields with Gemini, or enter manually.
          </p>
        </div>
        <Link
          href="/dashboard/offers"
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          My Offers
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <label htmlFor="offerFile" className="block text-sm font-medium text-slate-700">
          Offer Document (PDF, PNG, JPEG, WEBP — max 5MB)
        </label>
        <input
          id="offerFile"
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            resetDraft();
          }}
          className="mt-2 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-slate-800 hover:file:bg-slate-200"
        />

        {previewUrl && file && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="mb-2 text-xs font-medium text-slate-500">
              Preview: {file.name} ({Math.round(file.size / 1024)} KB)
            </p>
            {file.type === 'application/pdf' ? (
              <iframe src={previewUrl} title="Offer PDF Preview" className="h-64 w-full rounded border" />
            ) : (
              <img src={previewUrl} alt="Offer preview" className="max-h-64 rounded border object-contain" />
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!file || extracting}
            onClick={handleExtract}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {extracting ? 'Extracting with Gemini...' : 'Extract Details'}
          </button>
          <button
            type="button"
            onClick={() => {
              draftGenRef.current += 1;
              setExtracting(false);
              setShowForm(true);
              setError(null);
            }}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Enter Manually
          </button>
        </div>
      </section>

      {showForm && (
        <form onSubmit={handleSave} className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Confirm Offer Details</h2>
            {fileHash && (
              <span className="font-mono text-xs text-slate-500">
                SHA-256: {fileHash.slice(0, 12)}...
              </span>
            )}
          </div>

          {form.redFlags.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-900">AI-Detected Red Flags</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-amber-800">
                {form.redFlags.map((flag, i) => (
                  <li key={`${i}-${flag.slice(0, 20)}`}>{flag}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="company" className="block text-sm font-medium text-slate-700">Company *</label>
              <input
                id="company"
                required
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="role" className="block text-sm font-medium text-slate-700">Role *</label>
              <input
                id="role"
                required
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="candidateName" className="block text-sm font-medium text-slate-700">Candidate Name *</label>
              <input
                id="candidateName"
                required
                value={form.candidateName}
                onChange={(e) => setForm({ ...form, candidateName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="location" className="block text-sm font-medium text-slate-700">Location</label>
              <input
                id="location"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ctc" className="block text-sm font-medium text-slate-700">Annual CTC *</label>
              <input
                id="ctc"
                type="number"
                min="0"
                step="any"
                required
                value={form.ctc}
                onChange={(e) => setForm({ ...form, ctc: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="currency" className="block text-sm font-medium text-slate-700">Currency *</label>
              <input
                id="currency"
                required
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="joiningDate" className="block text-sm font-medium text-slate-700">Joining Date</label>
              <input
                id="joiningDate"
                type="date"
                value={form.joiningDate}
                onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="hrName" className="block text-sm font-medium text-slate-700">HR Name</label>
              <input
                id="hrName"
                value={form.hrName}
                onChange={(e) => setForm({ ...form, hrName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="hrEmail" className="block text-sm font-medium text-slate-700">HR Email</label>
              <input
                id="hrEmail"
                type="email"
                value={form.hrEmail}
                onChange={(e) => setForm({ ...form, hrEmail: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {saving ? 'Saving Offer...' : 'Confirm & Save Offer'}
          </button>
        </form>
      )}
    </main>
  );
}
