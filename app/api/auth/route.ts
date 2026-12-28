import { NextResponse, type NextRequest } from 'next/server';
import { rateLimit } from '@/lib/auth/rate-limit';
import { supabaseServer } from '@/lib/supabase/server';
import { isConfigured } from '@/lib/supabase/config';
import { forgotSchema, loginSchema, registerSchema, resetSchema } from '@/lib/validation/schemas';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  // same-origin only
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return fail('Bad origin', 403);
  if (!isConfigured) return fail('Supabase is not configured yet. Add the environment variables (see README).', 503);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  const action = String(body?.action ?? '');
  if (!rateLimit(`${action}:${ip}`, action === 'login' ? 10 : 5, 60_000)) return fail('Too many attempts. Wait a minute and try again.', 429);
  const site = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
  const sb = await supabaseServer();

  if (action === 'login') {
    const p = loginSchema.safeParse(body); if (!p.success) return fail(p.error.issues[0].message);
    const { error } = await sb.auth.signInWithPassword(p.data);
    if (error) return fail(/confirm/i.test(error.message) ? 'Please confirm your email first.' : 'Wrong email or password.', 401);
  } else if (action === 'register') {
    const p = registerSchema.safeParse(body); if (!p.success) return fail(p.error.issues[0].message);
    const { data, error } = await sb.auth.signUp({
      email: p.data.email, password: p.data.password,
      options: { data: { full_name: p.data.full_name }, emailRedirectTo: `${site}/auth/callback?next=/onboarding` },
    });
    if (error) return fail('Could not create the account. Try a different email or a stronger password.');
    return NextResponse.json({ ok: true, needsConfirmation: !data.session });
  } else if (action === 'forgot') {
    const p = forgotSchema.safeParse(body); if (!p.success) return fail(p.error.issues[0].message);
    await sb.auth.resetPasswordForEmail(p.data.email, { redirectTo: `${site}/auth/callback?next=/reset-password` });
  } else if (action === 'reset') {
    const p = resetSchema.safeParse(body); if (!p.success) return fail(p.error.issues[0].message);
    const { error } = await sb.auth.updateUser({ password: p.data.password });
    if (error) return fail('Reset link expired. Request a new one.', 401);
  } else return fail('Unknown action');
  return NextResponse.json({ ok: true });
}
