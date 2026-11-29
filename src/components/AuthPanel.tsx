'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  type UserCredential,
} from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';

export function AuthPanel() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect') ?? '';
  const safeRedirect =
    rawRedirect.startsWith('/dashboard') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/dashboard';

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<'CANDIDATE' | 'HR'>('CANDIDATE');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const auth = getClientAuth();
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email, password);
        setSuccessMsg('Authenticated. Opening your workspace...');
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
        setError('An account with this email already exists. Please sign in.');
        return;
      }

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Registration failed');
      }

      await cred.user.getIdToken(true);
      setSuccessMsg('Account verified. Opening your workspace...');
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
    setSuccessMsg(null);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-[#E5E2D9] bg-white p-6 shadow-xs sm:p-7">
        <div className="mb-6 flex border-b border-[#E5E2D9] text-sm font-medium">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
              setSuccessMsg(null);
            }}
            className={`border-b-2 pb-2.5 pr-5 transition ${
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
              setSuccessMsg(null);
            }}
            className={`border-b-2 px-5 pb-2.5 transition ${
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
            className="mb-4 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-3.5 py-2.5 text-xs font-medium text-[#9E2A2B]"
          >
            {error}
          </div>
        )}

        {successMsg && (
          <div className="mb-4 rounded border border-[#16423C]/30 bg-[#16423C]/10 px-3.5 py-2.5 text-xs font-medium text-[#16423C]">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label htmlFor="auth-displayName" className="block text-xs font-medium text-[#14171A]">
                  Full name
                </label>
                <input
                  id="auth-displayName"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1.5 w-full rounded border border-[#D4CFC4] bg-white px-3.5 py-2 text-sm text-[#14171A] placeholder:text-[#78756E] focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
                  placeholder="Alex Rivera"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#14171A]">Select account role</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2.5" role="group" aria-label="Account role">
                  <button
                    type="button"
                    onClick={() => setRole('CANDIDATE')}
                    className={`rounded border p-3 text-left transition ${
                      role === 'CANDIDATE'
                        ? 'border-[#1B365D] bg-[#1B365D] text-white'
                        : 'border-[#D4CFC4] bg-[#F7F6F2] text-[#14171A] hover:border-[#1B365D]'
                    }`}
                  >
                    <p className="text-xs font-semibold">Candidate</p>
                    <p className={`mt-0.5 text-[11px] ${role === 'CANDIDATE' ? 'text-slate-200' : 'text-[#4A5056]'}`}>
                      Verify offers &amp; grant consent
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('HR')}
                    className={`rounded border p-3 text-left transition ${
                      role === 'HR'
                        ? 'border-[#1B365D] bg-[#1B365D] text-white'
                        : 'border-[#D4CFC4] bg-[#F7F6F2] text-[#14171A] hover:border-[#1B365D]'
                    }`}
                  >
                    <p className="text-xs font-semibold">HR verifier</p>
                    <p className={`mt-0.5 text-[11px] ${role === 'HR' ? 'text-slate-200' : 'text-[#4A5056]'}`}>
                      Verify shared compensation
                    </p>
                  </button>
                </div>
              </div>

              {role === 'HR' && (
                <div>
                  <label htmlFor="auth-companyName" className="block text-xs font-medium text-[#14171A]">
                    Organization name
                  </label>
                  <input
                    id="auth-companyName"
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
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#14171A]">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded border border-[#D4CFC4] bg-white px-3.5 py-2 text-sm text-[#14171A] placeholder:text-[#78756E] focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
              placeholder="you@company.com"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-[#14171A]">
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded border border-[#D4CFC4] bg-white py-2 pl-3.5 pr-16 text-sm text-[#14171A] placeholder:text-[#78756E] focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
                placeholder="Minimum 6 characters"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Toggle password visibility"
                aria-pressed={showPassword}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[#4A5056] hover:text-[#14171A]"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded bg-[#1B365D] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#142947] focus:outline-none focus:ring-2 focus:ring-[#1B365D] focus:ring-offset-2 disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : mode === 'signin' ? 'Sign in to workspace' : 'Create verified account'}
          </button>
        </form>
      </div>

      <div className="rounded-md border border-[#E5E2D9] bg-white p-4">
        <p className="text-xs font-medium text-[#14171A]">Evaluator Quick-Fill (seeded demo accounts)</p>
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
    </div>
  );
}
