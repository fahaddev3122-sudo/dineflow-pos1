'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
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
      <Card className="max-w-lg"><form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Name" error={e.name?.message}><Input {...form.register('name')} /></Field>
        <Field label="Email" error={e.email?.message}><Input type="email" {...form.register('email')} /></Field>
        <Field label="Message" error={e.message?.message}><Textarea {...form.register('message')} /></Field>
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>Send message</Button>
      </form></Card>
    </Page>
  );
}
