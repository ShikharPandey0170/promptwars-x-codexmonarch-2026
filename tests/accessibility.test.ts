import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const ROOT = resolve(process.cwd());
const readRepoFile = (relPath: string) => readFileSync(resolve(ROOT, relPath), 'utf8');

test('A11y 1. Root layout sets lang="en", dashboard provides skip link, and globals.css respects reduced motion', () => {
  const rootLayout = readRepoFile('src/app/layout.tsx');
  const dashboardLayout = readRepoFile('src/app/dashboard/layout.tsx');
  const globalsCss = readRepoFile('src/app/globals.css');

  assert.match(rootLayout, /lang="en"/);
  assert.match(dashboardLayout, /href="#main-content"/);
  assert.match(dashboardLayout, /Skip to main content/);
  assert.match(globalsCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test('A11y 2. DashboardSidebar marks active links with aria-current="page" and handles Escape + focus', () => {
  const sidebar = readRepoFile('src/components/DashboardSidebar.tsx');

  assert.match(sidebar, /aria-current=\{active \? 'page' : undefined\}/);
  assert.match(sidebar, /aria-modal="true"/);
  assert.match(sidebar, /e\.key === 'Escape'/);
  assert.match(sidebar, /previousFocusRef/);
});

test('A11y 3. Data tables include sr-only captions and explicit scope="col" headers', () => {
  const consentSection = readRepoFile('src/components/ConsentManagementSection.tsx');
  const blacklistPage = readRepoFile('src/app/blacklist/page.tsx');

  for (const source of [consentSection, blacklistPage]) {
    assert.match(source, /<caption className="sr-only">/);
    assert.match(source, /<th scope="col"/);
  }
});

test('A11y 4. Live regions, busy/invalid states, and error boundaries expose semantic ARIA attributes', () => {
  const consentSection = readRepoFile('src/components/ConsentManagementSection.tsx');
  const offersPage = readRepoFile('src/app/dashboard/offers/page.tsx');
  const blacklistPage = readRepoFile('src/app/blacklist/page.tsx');
  const rootError = readRepoFile('src/app/error.tsx');
  const dashError = readRepoFile('src/app/dashboard/error.tsx');
  const notFound = readRepoFile('src/app/not-found.tsx');

  assert.match(consentSection, /aria-invalid=/);
  assert.match(consentSection, /aria-describedby=/);
  assert.match(consentSection, /aria-busy=\{granting\}/);
  assert.match(offersPage, /role="status"\s+aria-live="polite"/);
  assert.match(offersPage, /aria-busy="true"/);
  assert.match(blacklistPage, /role="status"\s+aria-live="polite"/);
  assert.match(rootError, /role="alert"/);
  assert.match(rootError, /aria-live="assertive"/);
  assert.match(dashError, /role="alert"/);
  assert.match(dashError, /aria-live="assertive"/);
  assert.match(notFound, /<main\b/);
});
