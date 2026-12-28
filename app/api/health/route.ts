import { isConfigured } from '@/lib/supabase/config';
export const dynamic = 'force-dynamic';
export const GET = () => Response.json({ ok: true, supabaseConfigured: isConfigured });
