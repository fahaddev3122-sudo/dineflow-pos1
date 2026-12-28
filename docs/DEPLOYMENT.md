# Deployment

## 1. Supabase
1. Create a project at supabase.com. Keep the database password safe.
2. Open **SQL Editor**. Run each file in `supabase/migrations/` **in number order** (0001 to 0005): paste the whole file, press Run, wait for success, then the next. Run each only once, on a new project.
3. **Authentication → Providers → Email**: keep **Confirm email ON**. Staff invitations rely on it; with it off, anyone could claim an invitation by typing that email.
4. **Project Settings → API**: copy the Project URL and the `anon` (or publishable) key.
5. For real customers, set up **custom SMTP** (Authentication → Emails). The built-in mailer is heavily rate limited and meant for testing.

## 2. GitHub
Create a **private** repository and upload the contents of the `dineflow-pos` folder, so that `package.json` sits at the top. GitHub Desktop is the easiest way for a folder with many files. Do not upload `node_modules`, `.next` or `.env.local`.

## 3. Vercel
1. **Add New → Project**, import the repository. Framework: Next.js (detected).
2. Add the environment variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`.
3. Deploy. After changing any variable, redeploy.

Vercel's free Hobby plan is for non-commercial use. Selling this software needs a paid Vercel plan. Check current Supabase limits too: free projects can be paused when idle.

## 4. Connect the URLs
In Supabase **Authentication → URL Configuration**: set **Site URL** to your Vercel address and add `https://YOUR-SITE/auth/callback**` to **Redirect URLs**. Put the same address in `NEXT_PUBLIC_SITE_URL`.

Email links must be opened in the same browser that requested them.

## 5. First Super Admin
1. Register on your own site and confirm your email.
2. In the Supabase SQL Editor run (with your email):
```sql
insert into public.platform_admins(user_id)
select id from public.profiles where email = 'you@example.com';
```
3. Sign in and open `/super-admin`. There is no default admin password anywhere.

## 6. Check before selling
- Register a test business, add a product, make a sale, print a receipt.
- Open the POS once online, switch off the internet, make a sale, switch it back on, check **Sync status**.
- Register a second business and confirm it sees none of the first one's data.
- Test password reset, a product image upload and the kitchen screen's live update (these were not tested against a real Supabase project).
- Test your actual printer and barcode scanner.
- Edit the prices in Super Admin → Plans; the defaults are placeholders.
- Have a lawyer review the Privacy Policy and Terms; replace the sample testimonials.

## Selling subscriptions
No payment gateway is connected. A customer pays you (bank transfer, etc.), then in **Super Admin → Businesses → Manage** you record the payment and set the new "valid until" date. To add a gateway, implement `lib/billing/gateway.ts` and a webhook route that verifies the provider's signature; that server route will need server-only credentials.

## Updating later
Never edit a migration that has already been run. Add a new file such as `0006_change.sql` and run it.
