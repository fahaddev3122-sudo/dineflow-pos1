# DineFlow POS
**One Platform. Every Business.** Offline-first, multi-tenant POS SaaS built with Next.js (App Router), TypeScript, Tailwind CSS, shadcn-style UI components, Supabase and IndexedDB.

Read next:
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Supabase, GitHub, Vercel and first admin (also `docs/DEPLOYMENT-STEPS.xlsx`)
- [docs/OFFLINE.md](docs/OFFLINE.md): what works offline, how sync and conflicts work, hardware
- [docs/FEATURES.md](docs/FEATURES.md): implemented, limited and missing features
- [docs/VERIFICATION.md](docs/VERIFICATION.md): what was tested and what was not

## Run on your computer (optional)
Needs Node.js 20.9 or newer.
```bash
npm install
cp .env.example .env.local   # then put your Supabase URL and anon key in it
npm run dev                  # http://localhost:3000
```
| Command | Purpose |
|---|---|
| `npm run build` / `npm start` | production build (the service worker is only active here) |
| `npm test` | money and offline-sync tests |
| `npm run test:db` | database security and order tests (needs PostgreSQL 15+ tools) |
| `npm run typecheck` | TypeScript check |

## Environment variables
| Name | Required | Meaning |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | public anon / publishable key |
| `NEXT_PUBLIC_SITE_URL` | yes in production | your site address, used in email links |

The service role key is **not used**. Never add it to this project.

## Layout
```
app/(marketing)  public website        app/(auth)      login, register, password reset
app/(app)        POS and back office   app/super-admin platform panel
components/      UI, POS, dashboard    lib/            money, offline, sync, auth, supabase
supabase/migrations  schema, security (RLS), business logic, plans
public/sw.js     service worker        tests/          unit and database tests
```
## Security model
Data isolation is enforced by PostgreSQL Row Level Security. Money and stock can only change through database functions that re-check role, branch, subscription and totals. `proxy.ts` only redirects visitors who are not signed in.


## Pakistan pricing refresh
The public plans are Starter (PKR 1,000/month), Professional (PKR 1,750/month), and Business (PKR 2,500/month). Existing plan codes are retained for compatibility. When updating an existing Supabase project, apply `supabase/migrations/0006_affordable_pricing.sql` in the Supabase SQL Editor so the database-backed pricing cards show the new amounts. The migration updates plan catalogue prices and limits; it does not change existing customer payment records.
