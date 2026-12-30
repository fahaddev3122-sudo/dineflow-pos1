'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { Page } from '@/components/layout/marketing';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/form';
import { Card } from '@/components/ui/misc';
import { supabase } from '@/lib/supabase/client';
import { isConfigured } from '@/lib/supabase/config';
import { contactSchema } from '@/lib/validation/schemas';

export default function Contact() {
  const form = useForm<z.infer<typeof contactSchema>>({ resolver: zodResolver(contactSchema), defaultValues: { name: '', email: '', message: '' } });
  const [info, setInfo] = useState('');
  useEffect(() => { if (isConfigured) void supabase().from('platform_settings').select('value').eq('key', 'contact').maybeSingle().then(({ data }) => setInfo((data?.value as { text?: string })?.text ?? '')); }, []);
  const submit = form.handleSubmit(async (v) => {
    const { error } = await supabase().rpc('submit_contact', { p_name: v.name, p_email: v.email, p_message: v.message });
    if (error) return void toast.error(/Too many/.test(error.message) ? error.message : 'Could not send. Please try again.');
    toast.success('Message sent. We will reply by email.'); form.reset();
  });
  const e = form.formState.errors;
  return (
    <Page title="Contact Sales" intro="Ask about plans, setup or a demonstration.">
      {info && <p className="whitespace-pre-wrap">{info}</p>}
      <div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]"><Card className="h-fit space-y-5"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-gold">Talk to DineFlow</p><h2 className="mt-2 text-2xl font-extrabold">We’re here to help.</h2><p className="mt-2 text-sm leading-6 text-muted">Reach out for product information, setup questions or a walkthrough.</p></div><a className="flex items-center gap-3 text-sm font-semibold" href="tel:+923128548296"><span className="rounded-xl bg-soft p-3 text-accent"><Phone className="size-4"/></span>+92 312 8548296</a><a className="flex items-center gap-3 text-sm font-semibold" href="mailto:fahaddev3122@gmail.com"><span className="rounded-xl bg-soft p-3 text-accent"><Mail className="size-4"/></span>fahaddev3122@gmail.com</a><div className="flex items-center gap-3 text-sm font-semibold"><span className="rounded-xl bg-soft p-3 text-accent"><MapPin className="size-4"/></span>Karachi, Pakistan</div></Card><Card className="max-w-none"><form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Name" error={e.name?.message}><Input {...form.register('name')} /></Field>
        <Field label="Email" error={e.email?.message}><Input type="email" {...form.register('email')} /></Field>
        <Field label="Message" error={e.message?.message}><Textarea {...form.register('message')} /></Field>
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>Send message</Button>
      </form></Card></div>
    </Page>
  );
}
