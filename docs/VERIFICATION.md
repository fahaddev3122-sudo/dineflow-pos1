# Verification report (28 December 2026)

Environment: Node 22, PostgreSQL 16, Chromium (Playwright), Next.js 16.5.3.

| Check | Result |
|---|---|
| `npm ci` from the unzipped package | passed, 0 known vulnerabilities |
| `npm run build` from the unzipped package, without environment variables | passed, 32 routes |
| `npm run typecheck` | passed |
| `npm test` (money, discounts, tax, split, offline queue, retry, duplicates) | 15 of 15 passed |
| `npm run test:db` (tenant isolation, permissions, totals, idempotency, stock, reversal, settlement, cash, subscription) | passed |
| Browser end-to-end flow | 48 of 48 checks passed |

The browser flow covered: registration, login, adding a product, online sale, double-click protection, recipe deduction, barcode input, server stopped and browser offline, offline sale and settlement, print layout, reconnect without duplicates, Supabase unreachable while the browser is online, kitchen status, dashboard, CSV and PDF export, cash register, purchase receiving, settings, 375 px mobile layout on nine pages, super admin, suspension and second-tenant isolation.

## Important: what the browser test ran against
It did **not** use a real Supabase project or Vercel. It used the real migrations on PostgreSQL with PostgREST, plus a small stand-in for Supabase Auth. That test harness is not part of this package.

## Not tested
- Real Supabase Auth: confirmation emails, password reset links, session expiry over long offline periods
- Supabase Storage image upload and Realtime kitchen updates (the screen also polls every 15 seconds)
- Deployment on Vercel
- Physical printers, barcode scanners, cash drawers (scanner input and print layout were simulated)
- PWA install prompt, Safari/iOS, Firefox, Edge
- Load, performance with large catalogues, and independent security testing

A scan of the package found no keys or secrets; the only environment file is `.env.example` with placeholders.
