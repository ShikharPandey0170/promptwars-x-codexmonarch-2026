import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TrustOffer — Secure Recruitment Offer Verification',
  description: 'Verify recruitment offer letters, share compensation with consent, and report hiring fraud.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
