import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_KEY, SUPABASE_URL, isConfigured } from '@/lib/supabase/config';

// First gate only. The real authorisation is Row Level Security and checks inside database functions.
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const toLogin = () => NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(req.nextUrl.pathname)}`, req.url));
  if (!isConfigured) return toLogin();
  const sb = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user }, error } = await sb.auth.getUser();
  // If Supabase cannot be reached, serve the page shell so the till still opens. Data stays protected by RLS.
  const unreachable = error && (error.name === 'AuthRetryableFetchError' || (error.status ?? 0) >= 500);
  if (unreachable && !req.nextUrl.pathname.startsWith('/super-admin')) return res;
  if (!user) return toLogin();
  if (req.nextUrl.pathname.startsWith('/super-admin')) {
    const { data } = await sb.rpc('is_super_admin');
    if (!data) return NextResponse.redirect(new URL('/dashboard', req.url));
  }
  return res;
}
export const config = {
  matcher: ['/dashboard/:path*', '/pos/:path*', '/kitchen/:path*', '/inventory/:path*', '/menu/:path*', '/tables/:path*', '/orders/:path*',
    '/reports/:path*', '/customers/:path*', '/staff/:path*', '/expenses/:path*', '/settings/:path*', '/sync/:path*', '/super-admin/:path*', '/onboarding'],
};
