'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { clearContext } from '@/lib/auth/context';
import { forgotSchema, loginSchema, registerSchema, resetSchema } from '@/lib/validation/schemas';

const MODES = {
  login: { title: 'Welcome back', schema: loginSchema, button: 'Sign in', fields: ['email', 'password'] },
  register: { title: 'Start your free trial', schema: registerSchema, button: 'Create account', fields: ['full_name', 'email', 'password'] },
  forgot: { title: 'Reset your password', schema: forgotSchema, button: 'Send reset link', fields: ['email'] },
  reset: { title: 'Choose a new password', schema: resetSchema, button: 'Save password', fields: ['password'] },
} as const;
const LABEL: Record<string, string> = { full_name: 'Your name', email: 'Email', password: 'Password' };

export function AuthForm({ mode }: { mode: keyof typeof MODES }) {
  const cfg = MODES[mode];
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const form = useForm<Record<string, string>>({ resolver: zodResolver(cfg.schema as any) });
  const submit = form.handleSubmit(async (values) => {
    setError(''); setNotice('');
    const res = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: mode, ...values }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) return setError(data?.error ?? 'No connection. Please try again.');
    if (mode === 'forgot') return setNotice('If an account exists for that email, a reset link is on its way.');
    if (data.needsConfirmation) return setNotice('Check your inbox and click the confirmation link to continue.');
    clearContext();
    const next = new URLSearchParams(location.search).get('next');
    window.location.assign(mode === 'register' ? '/onboarding' : mode === 'login' && next?.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');
  });
  return (
    <form onSubmit={submit} className="rise w-full max-w-sm space-y-4" noValidate>
      <h1 className="text-2xl font-bold">{cfg.title}</h1>
      {cfg.fields.map((f) => (
        <Field key={f} label={LABEL[f]} error={form.formState.errors[f]?.message as string}>
          <Input type={f === 'password' ? 'password' : f === 'email' ? 'email' : 'text'} autoComplete={f === 'password' ? (mode === 'login' ? 'current-password' : 'new-password') : f === 'email' ? 'email' : 'name'} {...form.register(f)} />
        </Field>
      ))}
      {error && <p role="alert" className="rounded-xl bg-danger/15 p-3 text-sm text-danger">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-ok/15 p-3 text-sm text-ok">{notice}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? 'Please wait…' : cfg.button}</Button>
      <div className="space-y-1 text-center text-sm text-muted">
        {mode === 'login' && <><p><Link className="underline" href="/forgot-password">Forgot password?</Link></p><p>New here? <Link className="font-semibold text-accent underline" href="/register">Create an account</Link></p></>}
        {mode === 'register' && <p>By continuing you accept the <Link className="underline" href="/terms">Terms</Link>. <Link className="underline" href="/login">Sign in instead</Link></p>}
        {mode === 'forgot' && <Link className="underline" href="/login">Back to sign in</Link>}
      </div>
    </form>
  );
}
