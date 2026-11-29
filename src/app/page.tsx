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

const PILLARS = [
  {
    title: 'AI Offer Verification',
    desc: 'Gemini 2.5 Flash extracts structured terms and flags fee requests, urgency tactics, and domain mismatches.',
  },
  {
    title: 'Duplicate Fingerprinting',
    desc: 'Atomic SHA-256 file hashing and normalized offer fingerprints detect exact and near-duplicate letters.',
  },
  {
    title: 'Consent-Gated Compensation',
    desc: 'CTC and joining dates stay encrypted/isolated by default; candidates grant and revoke time-bound access.',
  },
  {
    title: 'Evidence-Backed Blacklist',
    desc: 'Moderator-reviewed fraud reports feed a public searchable blacklist and automatically boost risk scores.',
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
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-4 py-12">
      <div className="grid items-start gap-12 lg:grid-cols-12">
        <section className="space-y-6 lg:col-span-7">
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">
              TrustOffer
            </span>
            <Link
              href="/blacklist"
              className="text-xs font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-900"
            >
              Browse Public Fraud Blacklist →
            </Link>
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Verify recruitment offers before you trust them.
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-slate-600">
            A consent-first platform for candidates, HR teams, and moderators to detect fake or
            duplicate offer letters, protect compensation privacy, and maintain an accountable
            hiring ecosystem.
          </p>

          <dl className="grid gap-4 pt-2 sm:grid-cols-2">
            {PILLARS.map((p) => (
              <div key={p.title} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <dt className="text-sm font-semibold text-slate-900">{p.title}</dt>
                <dd className="mt-1 text-xs leading-relaxed text-slate-600">{p.desc}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex rounded-lg bg-slate-100 p-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-1.5 transition ${
                  mode === 'signin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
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
                className={`flex-1 rounded-md py-1.5 transition ${
                  mode === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Sign Up
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <>
                  <div>
                    <label htmlFor="displayName" className="block text-sm font-medium text-slate-700">
                      Full Name
                    </label>
                    <input
                      id="displayName"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      placeholder="Alex Rivera"
                    />
                  </div>

                  <div>
                    <label htmlFor="role" className="block text-sm font-medium text-slate-700">
                      Role
                    </label>
                    <select
                      id="role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as 'CANDIDATE' | 'HR')}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    >
                      <option value="CANDIDATE">Candidate</option>
                      <option value="HR">HR / Recruiter</option>
                    </select>
                  </div>

                  {role === 'HR' && (
                    <div>
                      <label htmlFor="companyName" className="block text-sm font-medium text-slate-700">
                        Company Name
                      </label>
                      <input
                        id="companyName"
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                        placeholder="Acme Corp"
                      />
                    </div>
                  )}
                </>
              )}

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  placeholder="••••••••"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                {loading ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            </form>
          </div>

          <details className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-xs">
            <summary className="cursor-pointer font-semibold text-slate-900">
              Demo Credentials for Judges (requires <code className="font-mono">npm run seed:demo</code>)
            </summary>
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span>Candidate: <code className="font-mono">candidate.demo@trustoffer.local</code></span>
                <button
                  type="button"
                  onClick={() => fillDemo('candidate.demo@trustoffer.local', 'DemoPass123!')}
                  className="rounded border border-slate-300 px-2 py-0.5 font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Fill
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>HR Verifier: <code className="font-mono">hr.demo@trustoffer.local</code></span>
                <button
                  type="button"
                  onClick={() => fillDemo('hr.demo@trustoffer.local', 'DemoPass123!')}
                  className="rounded border border-slate-300 px-2 py-0.5 font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Fill
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Admin: <code className="font-mono">admin@promptwars.local</code></span>
                <button
                  type="button"
                  onClick={() => fillDemo('admin@promptwars.local', 'AdminPassword123!')}
                  className="rounded border border-slate-300 px-2 py-0.5 font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Fill
                </button>
              </div>
            </div>
          </details>
        </section>
      </div>
    </main>
  );
}
