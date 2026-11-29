'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  type UserCredential,
} from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';

const TRUST_SIGNALS = [
  {
    label: 'SHA-256 Deduplication',
    detail: 'Exact file-hash and normalized offer fingerprinting catch recycled letters.',
  },
  {
    label: 'Gemini 2.5 Extraction',
    detail: 'Server-side structured parsing surfaces hidden fee demands and domain mismatches.',
  },
  {
    label: 'Zero-Leak Consent',
    detail: 'Compensation stays isolated by default; grant and revoke access per email with expiry.',
  },
  {
    label: 'Public Blacklist',
    detail: 'Moderator-verified fraud reports feed a searchable registry and boost risk scores.',
  },
];

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<'CANDIDATE' | 'HR'>('CANDIDATE');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const auth = getClientAuth();
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email, password);
        router.push('/dashboard');
        return;
      }

      let cred: UserCredential;
      try {
        cred = await createUserWithEmailAndPassword(auth, email, password);
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code !== 'auth/email-already-in-use') throw err;
        cred = await signInWithEmailAndPassword(auth, email, password);
      }

      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          displayName,
          role,
          ...(role === 'HR' ? { companyName } : {}),
        }),
      });

      if (res.status === 409) {
        setMode('signin');
        setError('Account already exists. Please sign in.');
        return;
      }

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Registration failed');
      }

      await cred.user.getIdToken(true);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string, demoPass: string) {
    setMode('signin');
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5 text-base font-bold tracking-tight text-[#0F172A]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E293B] text-white">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V6l7-3z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12l2 2 3.5-3.5" />
              </svg>
            </span>
            <span>TrustOffer</span>
          </div>
          <Link
            href="/blacklist"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
          >
            Explore Public Blacklist
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid items-start gap-12 lg:grid-cols-12">
          <section className="space-y-8 lg:col-span-7">
            <div className="space-y-4">
              <h1 className="text-4xl font-bold tracking-[-0.03em] text-[#0F172A] sm:text-5xl">
                Verify recruitment offers before you trust them.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-slate-600">
                A consent-first verification ledger for candidates, HR teams, and platform
                moderators. Detect forged or duplicate offer letters, keep compensation private by
                default, and hold bad actors accountable.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/blacklist"
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E293B] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#3730A3] focus:ring-offset-2"
              >
                Explore Public Blacklist
                <span aria-hidden="true">→</span>
              </Link>
              <span className="font-mono text-xs text-slate-500">
                Server-verified · Append-only audit trail
              </span>
            </div>

            <dl className="grid gap-4 pt-2 sm:grid-cols-2">
              {TRUST_SIGNALS.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs"
                >
                  <dt className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                    <span className="h-2 w-2 rounded-full bg-[#3730A3]" />
                    {item.label}
                  </dt>
                  <dd className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.detail}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <div className="mb-6 flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2 transition ${
                    mode === 'signin'
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2 transition ${
                    mode === 'signup'
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <>
                    <div>
                      <label htmlFor="displayName" className="block text-xs font-semibold text-slate-700">
                        Full Name
                      </label>
                      <input
                        id="displayName"
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#3730A3] focus:outline-none focus:ring-2 focus:ring-[#3730A3]/20"
                        placeholder="Alex Rivera"
                      />
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-slate-700">Account Role</span>
                      <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label="Account Role">
                        {(['CANDIDATE', 'HR'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setRole(r)}
                            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                              role === r
                                ? 'border-[#3730A3] bg-indigo-50 text-[#3730A3]'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {r === 'CANDIDATE' ? 'Candidate' : 'HR Verifier'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {role === 'HR' && (
                      <div>
                        <label htmlFor="companyName" className="block text-xs font-semibold text-slate-700">
                          Organization Name
                        </label>
                        <input
                          id="companyName"
                          type="text"
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#3730A3] focus:outline-none focus:ring-2 focus:ring-[#3730A3]/20"
                          placeholder="Acme Corp"
                        />
                      </div>
                    )}
                  </>
                )}

                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-slate-700">
                    Email Address
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#3730A3] focus:outline-none focus:ring-2 focus:ring-[#3730A3]/20"
                    placeholder="you@company.com"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#3730A3] focus:outline-none focus:ring-2 focus:ring-[#3730A3]/20"
                    placeholder="••••••••"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-[#3730A3] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-900 focus:outline-none focus:ring-2 focus:ring-[#3730A3] focus:ring-offset-2 disabled:opacity-50"
                >
                  {loading ? 'Authenticating...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
                </button>
              </form>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-[#0F172A]">
                Quick Demo Credentials (for seeded environments)
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('candidate.demo@trustoffer.local', 'DemoPass123!')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#3730A3] hover:text-[#3730A3]"
                >
                  Fill Candidate
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('hr.demo@trustoffer.local', 'DemoPass123!')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#3730A3] hover:text-[#3730A3]"
                >
                  Fill HR
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin@promptwars.local', 'AdminPassword123!')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#3730A3] hover:text-[#3730A3]"
                >
                  Fill Admin
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
