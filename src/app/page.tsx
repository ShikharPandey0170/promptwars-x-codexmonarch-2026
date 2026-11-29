'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  type UserCredential,
} from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect') ?? '';
  const safeRedirect =
    rawRedirect.startsWith('/dashboard') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/dashboard';
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [sampleMode, setSampleMode] = useState<'genuine' | 'flagged'>('genuine');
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
        router.push(safeRedirect);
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
      router.push(safeRedirect);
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
    <div className="min-h-screen bg-[#F7F6F2]">
      <header className="border-b border-[#E5E2D9] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded border border-[#1B365D] bg-[#1B365D] text-white">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V6l7-3z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12l2 2 3.5-3.5" />
              </svg>
            </span>
            <span className="font-serif text-xl font-semibold tracking-tight text-[#14171A]">
              TrustOffer
            </span>
          </div>
          <Link
            href="/blacklist"
            className="rounded border border-[#E5E2D9] bg-[#F7F6F2] px-3.5 py-1.5 text-xs font-medium text-[#14171A] transition hover:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]"
          >
            Public blacklist
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid items-start gap-12 lg:grid-cols-12">
          <section className="space-y-8 lg:col-span-7">
            <div className="space-y-4">
              <h1 className="max-w-xl font-serif text-4xl font-semibold leading-[1.12] tracking-[-0.02em] text-[#14171A] sm:text-5xl">
                Check an offer letter before you pay a rupee or sign a contract.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-[#4A5056]">
                TrustOffer hashes your employment offer, checks HR domains and fee demands with
                Gemini 2.5 Flash, isolates compensation behind time-bound consent, and maintains a
                moderator-verified fraud blacklist.
              </p>
            </div>

            <div className="rounded-md border border-[#E5E2D9] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2D9] pb-4">
                <div>
                  <p className="font-serif text-lg font-semibold text-[#14171A]">
                    Sample verification certificate
                  </p>
                  <p className="text-xs text-[#4A5056]">
                    Inspect how TrustOffer scores genuine versus fraudulent offers.
                  </p>
                </div>
                <div className="flex rounded border border-[#E5E2D9] bg-[#F7F6F2] p-0.5 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setSampleMode('genuine')}
                    className={`rounded px-2.5 py-1 transition ${
                      sampleMode === 'genuine'
                        ? 'bg-white text-[#16423C] shadow-2xs'
                        : 'text-[#4A5056] hover:text-[#14171A]'
                    }`}
                  >
                    Likely Genuine
                  </button>
                  <button
                    type="button"
                    onClick={() => setSampleMode('flagged')}
                    className={`rounded px-2.5 py-1 transition ${
                      sampleMode === 'flagged'
                        ? 'bg-white text-[#9E2A2B] shadow-2xs'
                        : 'text-[#4A5056] hover:text-[#14171A]'
                    }`}
                  >
                    Likely Fake
                  </button>
                </div>
              </div>

              {sampleMode === 'genuine' ? (
                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-serif text-base font-semibold text-[#14171A]">
                      Software Engineer, Stripe
                    </span>
                    <span className="rounded border border-[#16423C]/30 bg-[#16423C]/10 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#16423C]">
                      Risk 0/100 · Likely Genuine
                    </span>
                  </div>
                  <dl className="grid gap-2 border-t border-[#E5E2D9] pt-3 text-xs sm:grid-cols-2">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#4A5056]">HR domain</dt>
                      <dd className="font-mono text-[#14171A]">stripe.com (verified)</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#4A5056]">Compensation</dt>
                      <dd className="font-mono text-[#16423C]">Sealed vault (consent-only)</dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-serif text-base font-semibold text-[#14171A]">
                      Cloud Associate, Apex Global Solutions
                    </span>
                    <span className="rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#9E2A2B]">
                      Risk 95/100 · Likely Fake
                    </span>
                  </div>
                  <ul className="space-y-1 border-t border-[#E5E2D9] pt-3 text-xs text-[#9E2A2B]">
                    <li>Requests INR 4,500 refundable laptop security deposit</li>
                    <li>HR email uses free webmail domain (gmail.com)</li>
                  </ul>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#4A5056]">
              <Link
                href="/blacklist"
                className="font-semibold text-[#1B365D] underline underline-offset-4 hover:text-[#14171A]"
              >
                Search the public fraud blacklist
              </Link>
              <span>SHA-256 deduplication and append-only audit logs enabled.</span>
            </div>
          </section>

          <section className="lg:col-span-5">
            <div className="rounded-md border border-[#E5E2D9] bg-white p-6 sm:p-7">
              <div className="mb-6 flex border-b border-[#E5E2D9] text-sm font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className={`border-b-2 pb-2.5 pr-4 transition ${
                    mode === 'signin'
                      ? 'border-[#1B365D] text-[#14171A]'
                      : 'border-transparent text-[#4A5056] hover:text-[#14171A]'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className={`border-b-2 px-4 pb-2.5 transition ${
                    mode === 'signup'
                      ? 'border-[#1B365D] text-[#14171A]'
                      : 'border-transparent text-[#4A5056] hover:text-[#14171A]'
                  }`}
                >
                  Create account
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-3.5 py-2.5 text-sm text-[#9E2A2B]"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <>
                    <div>
                      <label htmlFor="displayName" className="block text-xs font-medium text-[#14171A]">
                        Full name
                      </label>
                      <input
                        id="displayName"
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="mt-1.5 w-full rounded border border-[#D4CFC4] bg-white px-3.5 py-2 text-sm text-[#14171A] placeholder:text-[#78756E] focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
                        placeholder="Alex Rivera"
                      />
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-[#14171A]">Account role</span>
                      <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label="Account role">
                        {(['CANDIDATE', 'HR'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setRole(r)}
                            className={`rounded border px-3 py-2 text-xs font-medium transition ${
                              role === r
                                ? 'border-[#1B365D] bg-[#1B365D] text-white'
                                : 'border-[#D4CFC4] bg-[#F7F6F2] text-[#14171A] hover:border-[#1B365D]'
                            }`}
                          >
                            {r === 'CANDIDATE' ? 'Candidate' : 'HR verifier'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {role === 'HR' && (
                      <div>
                        <label htmlFor="companyName" className="block text-xs font-medium text-[#14171A]">
                          Organization name
                        </label>
                        <input
                          id="companyName"
                          type="text"
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          className="mt-1.5 w-full rounded border border-[#D4CFC4] bg-white px-3.5 py-2 text-sm text-[#14171A] placeholder:text-[#78756E] focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
                          placeholder="Stripe"
                        />
                      </div>
                    )}
                  </>
                )}

                <div>
                  <label htmlFor="email" className="block text-xs font-medium text-[#14171A]">
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full rounded border border-[#D4CFC4] bg-white px-3.5 py-2 text-sm text-[#14171A] placeholder:text-[#78756E] focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
                    placeholder="you@company.com"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-medium text-[#14171A]">
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded border border-[#D4CFC4] bg-white px-3.5 py-2 text-sm text-[#14171A] placeholder:text-[#78756E] focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
                    placeholder="Minimum 6 characters"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded bg-[#1B365D] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#142947] focus:outline-none focus:ring-2 focus:ring-[#1B365D] focus:ring-offset-2 disabled:opacity-50"
                >
                  {loading ? 'Authenticating...' : mode === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              </form>
            </div>

            <div className="mt-4 rounded-md border border-[#E5E2D9] bg-white p-4">
              <p className="text-xs font-medium text-[#14171A]">
                Seeded demo accounts
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('candidate.demo@trustoffer.local', 'DemoPass123!')}
                  className="rounded border border-[#D4CFC4] bg-[#F7F6F2] px-2.5 py-1.5 text-xs font-medium text-[#14171A] transition hover:border-[#1B365D]"
                >
                  Candidate
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('hr.demo@trustoffer.local', 'DemoPass123!')}
                  className="rounded border border-[#D4CFC4] bg-[#F7F6F2] px-2.5 py-1.5 text-xs font-medium text-[#14171A] transition hover:border-[#1B365D]"
                >
                  HR verifier
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin@promptwars.local', 'AdminPassword123!')}
                  className="rounded border border-[#D4CFC4] bg-[#F7F6F2] px-2.5 py-1.5 text-xs font-medium text-[#14171A] transition hover:border-[#1B365D]"
                >
                  Moderator
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7F6F2]" />}>
      <HomeContent />
    </Suspense>
  );
}
