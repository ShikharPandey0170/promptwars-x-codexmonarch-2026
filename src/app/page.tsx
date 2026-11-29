'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { AuthPanel } from '@/components/AuthPanel';
import { BrandMark } from '@/components/BrandMark';
import { RiskBadge } from '@/components/RiskBadge';
import { RiskScoreMeter } from '@/components/RiskScoreMeter';

const WORKFLOW_STEPS = [
  {
    title: 'Upload and hash document',
    body: 'Upload a PDF or image offer letter. TrustOffer computes a SHA-256 file hash and extracts structured terms with Gemini 2.5 Flash.',
  },
  {
    title: 'Inspect risk and duplicates',
    body: 'Deterministic rules check HR email domains, fee or deposit requests, normalized field fingerprints, and the verified fraud blacklist.',
  },
  {
    title: 'Share compensation with consent',
    body: 'Compensation stays sealed in a private vault. Grant time-bound access to specific HR verifiers and revoke anytime with full audit logging.',
  },
];

const SECURITY_GUARANTEES = [
  {
    title: 'Server-verified tokens and custom claims',
    body: 'Every API route verifies Firebase ID tokens server-side and enforces CANDIDATE, HR, and ADMIN permissions via custom claims.',
  },
  {
    title: 'Isolated compensation vault',
    body: 'CTC and joining dates live in a separate subcollection blocked by Firestore rules unless you are the owner, admin, or an active consent holder.',
  },
  {
    title: 'Append-only audit ledger',
    body: 'Uploads, risk checks, consent grants, revocations, and compensation views are written server-side to an immutable audit trail.',
  },
  {
    title: 'Evidence-backed public blacklist',
    body: 'Only moderator-approved fraud reports with evidence enter the public blacklist, protecting reporters while raising risk scores automatically.',
  },
];

export default function HomePage() {
  const [sampleMode, setSampleMode] = useState<'genuine' | 'flagged'>('genuine');

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#14171A]">
      <header className="sticky top-0 z-30 border-b border-[#E5E2D9] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <BrandMark href="/" />

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 text-xs font-medium text-[#4A5056] md:flex">
            <a href="#workflow" className="hover:text-[#14171A]">How it works</a>
            <a href="#security" className="hover:text-[#14171A]">Security</a>
            <Link href="/blacklist" className="hover:text-[#14171A]">Public blacklist</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth"
              className="rounded border border-[#D4CFC4] bg-white px-3.5 py-1.5 text-xs font-medium text-[#14171A] transition hover:border-[#1B365D]"
            >
              Sign in
            </Link>
            <a
              href="#auth"
              className="rounded bg-[#1B365D] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#142947]"
            >
              Verify an Offer
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <h1 className="font-serif text-4xl font-semibold leading-[1.08] tracking-[-0.02em] text-[#14171A] sm:text-5xl">
                Trust every offer. Verify every promise.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-[#4A5056]">
                TrustOffer is an AI-powered recruitment offer verification and consent-gated
                compensation ledger. Detect forged letters and fee scams before you sign, and share
                verified compensation only on your terms.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#auth"
                  className="rounded bg-[#1B365D] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#142947]"
                >
                  Verify an Offer
                </a>
                <a
                  href="#workflow"
                  className="rounded border border-[#D4CFC4] bg-white px-5 py-2.5 text-sm font-medium text-[#14171A] transition hover:border-[#1B365D]"
                >
                  Explore the Platform
                </a>
                <Link
                  href="/blacklist"
                  className="px-2 py-2 text-sm font-medium text-[#1B365D] underline underline-offset-4 hover:text-[#14171A]"
                >
                  Explore the Blacklist
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 font-mono text-[11px] text-[#4A5056]">
                <span className="rounded border border-[#E5E2D9] bg-white px-2.5 py-1">SHA-256 Hashing</span>
                <span className="rounded border border-[#E5E2D9] bg-white px-2.5 py-1">Gemini 2.5 Flash</span>
                <span className="rounded border border-[#E5E2D9] bg-white px-2.5 py-1">Consent-Gated Vault</span>
                <span className="rounded border border-[#E5E2D9] bg-white px-2.5 py-1">Append-Only Audit</span>
              </div>
            </div>

            {/* Interactive Verification Certificate Preview */}
            <div className="lg:col-span-6">
              <div className="min-h-[252px] rounded-md border-2 border-[#1B365D]/30 bg-white p-6 ring-1 ring-[#E5E2D9] ring-offset-4 ring-offset-[#F7F6F2]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2D9] pb-4">
                  <div>
                    <p className="text-xs font-medium text-[#4A5056]">Verification certificate preview</p>
                    <p className="font-serif text-lg font-semibold text-[#14171A]">
                      {sampleMode === 'genuine'
                        ? 'Software Engineer, Stripe'
                        : 'Cloud Associate, Apex Global Solutions'}
                    </p>
                  </div>

                  <div className="flex rounded border border-[#E5E2D9] bg-[#F7F6F2] p-0.5 text-xs font-medium">
                    <button
                      type="button"
                      aria-pressed={sampleMode === 'genuine'}
                      onClick={() => setSampleMode('genuine')}
                      className={`rounded px-2.5 py-1 transition ${
                        sampleMode === 'genuine' ? 'bg-white text-[#16423C]' : 'text-[#4A5056]'
                      }`}
                    >
                      Genuine
                    </button>
                    <button
                      type="button"
                      aria-pressed={sampleMode === 'flagged'}
                      onClick={() => setSampleMode('flagged')}
                      className={`rounded px-2.5 py-1 transition ${
                        sampleMode === 'flagged' ? 'bg-white text-[#9E2A2B]' : 'text-[#4A5056]'
                      }`}
                    >
                      Scam alert
                    </button>
                  </div>
                </div>

                {sampleMode === 'genuine' ? (
                  <div className="mt-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <RiskScoreMeter score={0} level="LOW" />
                      <RiskBadge level="LOW" label="Low AI Risk (0/100)" />
                    </div>
                    <dl className="divide-y divide-[#E5E2D9] border-t border-[#E5E2D9] text-xs">
                      <div className="flex justify-between py-2.5">
                        <dt className="text-[#4A5056]">SHA-256 fingerprint</dt>
                        <dd className="font-mono text-[#14171A]">8a3f9c...e21b (Unique)</dd>
                      </div>
                      <div className="flex justify-between py-2.5">
                        <dt className="text-[#4A5056]">HR domain check</dt>
                        <dd className="font-mono text-[#16423C]">stripe.com matches company</dd>
                      </div>
                      <div className="flex justify-between py-2.5">
                        <dt className="text-[#4A5056]">Employer confirmation</dt>
                        <dd className="font-mono text-[#4A5056]">Not independently confirmed</dd>
                      </div>
                      <div className="flex justify-between py-2.5">
                        <dt className="text-[#4A5056]">Compensation vault</dt>
                        <dd className="font-mono text-[#1B365D]">Sealed (consent-gated)</dd>
                      </div>
                    </dl>
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <RiskScoreMeter score={95} level="HIGH" />
                      <RiskBadge level="HIGH" label="Likely Fake (95/100)" />
                    </div>
                    <ul className="space-y-1.5 border-t border-[#E5E2D9] pt-3 text-xs text-[#9E2A2B]">
                      <li>Critical flag: Requests INR 4,500 refundable laptop security deposit</li>
                      <li>Domain mismatch: Uses free webmail (gmail.com) for corporate offer</li>
                      <li>Urgency pressure: Demands payment within 24 hours</li>
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="workflow" className="scroll-mt-20 border-y border-[#E5E2D9] bg-white py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="font-serif text-2xl font-semibold tracking-tight text-[#14171A] sm:text-3xl">
              Three-step verification workflow
            </h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {WORKFLOW_STEPS.map((step) => (
                <div key={step.title} className="rounded-md border border-[#E5E2D9] bg-[#F7F6F2] p-6">
                  <h3 className="font-serif text-lg font-semibold text-[#14171A]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4A5056]">{step.body}</p>
                </div>
              ))}
            </div>

            {/* Explainable Risk Scoring Breakdown */}
            <div className="mt-8 rounded-md border border-[#E5E2D9] bg-[#F7F6F2] p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E2D9] pb-3">
                <h3 className="font-serif text-lg font-semibold text-[#14171A]">
                  Explainable risk scoring weights
                </h3>
                <span className="font-mono text-xs text-[#4A5056]">Deterministic 0–100 scale</span>
              </div>
              <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="font-mono font-semibold text-[#9E2A2B]">+75 points</p>
                  <p className="mt-0.5 font-medium text-[#14171A]">Fee or deposit demands</p>
                  <p className="mt-0.5 text-[#4A5056]">Laptop deposits, registration fees, or UPI payment requests.</p>
                </div>
                <div>
                  <p className="font-mono font-semibold text-[#B45309]">+25 points</p>
                  <p className="mt-0.5 font-medium text-[#14171A]">Free webmail HR contact</p>
                  <p className="mt-0.5 text-[#4A5056]">Corporate offers sent from Gmail, Yahoo, or Outlook.</p>
                </div>
                <div>
                  <p className="font-mono font-semibold text-[#B45309]">+20 points</p>
                  <p className="mt-0.5 font-medium text-[#14171A]">Domain mismatch</p>
                  <p className="mt-0.5 text-[#4A5056]">Registrable HR domain does not match company name.</p>
                </div>
                <div>
                  <p className="font-mono font-semibold text-[#9E2A2B]">85+ floor</p>
                  <p className="mt-0.5 font-medium text-[#14171A]">Verified blacklist hit</p>
                  <p className="mt-0.5 text-[#4A5056]">Entity or domain confirmed in moderator-reviewed registry.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Security & Privacy */}
        <section id="security" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="font-serif text-2xl font-semibold tracking-tight text-[#14171A] sm:text-3xl">
              Security and privacy by architecture
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5056]">
              Built with strict separation between public verification metadata and private
              compensation records.
            </p>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {SECURITY_GUARANTEES.map((item) => (
              <div key={item.title} className="rounded-md border border-[#E5E2D9] bg-white p-6">
                <h3 className="font-serif text-lg font-semibold text-[#14171A]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4A5056]">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Split-Screen Authentication Section */}
        <section id="auth" className="scroll-mt-20 border-t border-[#E5E2D9] bg-white py-14">
          <div className="mx-auto grid max-w-6xl items-start gap-12 px-4 sm:px-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#14171A]">
                Open your verification workspace
              </h2>
              <p className="text-sm leading-relaxed text-[#4A5056]">
                Sign in as a candidate, HR verifier, or platform moderator. Candidate and HR
                accounts receive role-scoped custom claims immediately upon registration.
              </p>
              <div className="rounded-md border border-[#E5E2D9] bg-[#F7F6F2] p-5 text-xs text-[#4A5056]">
                <p className="font-semibold text-[#14171A]">Honest risk classification</p>
                <p className="mt-1 leading-relaxed">
                  TrustOffer separates automated AI risk scoring from employer confirmation. A low
                  risk score means no fraud indicators were found—not that the employer has
                  independently countersigned the letter.
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <Suspense fallback={<div className="h-96 animate-pulse rounded-md border border-[#E5E2D9] bg-[#F7F6F2]" />}>
                <AuthPanel />
              </Suspense>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E2D9] bg-[#F7F6F2] py-8 text-xs text-[#4A5056]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <span className="font-serif text-sm font-semibold text-[#14171A]">TrustOffer</span>
            <span>Recruitment offer verification and consent-gated compensation ledger</span>
          </div>
          <div className="flex gap-5">
            <Link href="/blacklist" className="hover:text-[#14171A]">Public blacklist</Link>
            <Link href="/auth" className="hover:text-[#14171A]">Sign in</Link>
            <Link href="/dashboard" className="hover:text-[#14171A]">Workspace</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
