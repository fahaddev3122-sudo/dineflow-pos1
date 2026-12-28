import { CloudOff, RefreshCw, Smartphone } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Cta, FeatureGrid } from '@/components/layout/marketing';
import { PricingCards } from '@/components/layout/pricing';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/misc';

const FAQ = [
  ['Does billing really work without internet?', 'Yes, after the device has been opened online once. Orders, cash payments and receipts work offline and upload later. Cloud reports, staff management and admin need a connection.'],
  ['Which printers are supported?', 'Any 58 mm or 80 mm thermal printer that your computer or tablet can print to from the browser.'],
  ['Do you process card payments?', 'DineFlow records card, bank and digital payments. You take the money on your own card machine or banking app.'],
  ['Can one business see another business data?', 'No. The database enforces separation on every record.'],
  ['Can I use it for a shop instead of a restaurant?', 'Yes. Barcode scanning, weighed items and stock tracking cover grocery and retail.'],
];
export default function Home() {
  return (
    <main>
      <section className="mx-auto max-w-6xl px-4 pt-16 text-center">
        <p className="mx-auto w-fit rounded-full border bg-card px-4 py-1 text-xs font-semibold text-accent">Offline-first POS for food and retail</p>
        <h1 className="rise mx-auto mt-5 max-w-3xl text-4xl font-extrabold leading-tight sm:text-6xl">One Platform.<br /><span className="text-gold">Every Business.</span></h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted">Billing, tables, kitchen, stock and reports for restaurants, cafes, bakeries, grocery and retail.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3"><Button asChild size="lg"><Link href="/register">Start Free Trial</Link></Button><Button asChild size="lg" variant="gold"><Link href="/features">Explore features</Link></Button><Button asChild size="lg" variant="outline"><Link href="/contact">Contact Sales</Link></Button></div>
        <div className="mt-12 overflow-hidden rounded-3xl border shadow-2xl"><Image src="/images/pos.png" alt="DineFlow POS billing screen with sample products" width={1440} height={900} priority className="w-full" /></div>
        <p className="mt-2 text-xs text-muted">Screenshots show sample data.</p>
      </section>
      <section className="mx-auto max-w-6xl space-y-6 px-4 pt-24"><h2 className="text-3xl font-extrabold">Everything behind the counter</h2><FeatureGrid /></section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 pt-24 md:grid-cols-3">
        <h2 className="text-3xl font-extrabold md:col-span-3">When the internet drops, the queue keeps moving</h2>
        {[[CloudOff, 'Keep selling', 'The menu and prices are stored on the device.'], [Smartphone, 'Saved locally first', 'Every sale is written to the device before anything is sent.'], [RefreshCw, 'Synced once', 'Each sale carries a unique ID, so retries never create duplicates.']].map(([I, t, d]) => {
          const Icon = I as typeof CloudOff;
          return <Card key={t as string}><Icon className="size-6 text-accent" /><h3 className="mt-3 font-bold">{t as string}</h3><p className="text-sm text-muted">{d as string}</p></Card>;
        })}
      </section>
      <section className="mx-auto max-w-6xl space-y-6 px-4 pt-24"><h2 className="text-3xl font-extrabold">See your day clearly</h2>
        <div className="grid gap-4 md:grid-cols-2">{[['/images/dashboard.png', 'Dashboard'], ['/images/kitchen.png', 'Kitchen display']].map(([src, alt]) => <Image key={src} src={src} alt={`${alt} with sample data`} width={1440} height={900} className="rounded-2xl border shadow-lg" />)}</div></section>
      <section className="mx-auto max-w-6xl space-y-6 px-4 pt-24"><h2 className="text-3xl font-extrabold">Simple pricing</h2><PricingCards /></section>
      <section className="mx-auto max-w-6xl space-y-4 px-4 pt-24">
        <h2 className="text-3xl font-extrabold">What owners might say</h2>
        <p className="text-sm font-semibold text-warn">Sample content: these are illustrations, not real customers. Replace them with genuine reviews.</p>
        <div className="grid gap-4 md:grid-cols-3">{[['The cashier kept billing through a long outage.', 'Sample cafe owner'], ['The kitchen stopped losing paper slips.', 'Sample restaurant manager'], ['Stock counts finally match the shelf.', 'Sample grocery owner']].map(([t, w]) => <Card key={w}><p>“{t}”</p><p className="mt-3 text-xs font-semibold uppercase text-muted">{w}</p></Card>)}</div>
      </section>
      <section className="mx-auto max-w-3xl space-y-3 px-4 pt-24"><h2 className="text-3xl font-extrabold">Questions</h2>{FAQ.map(([q, a]) => <details key={q} className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-2 text-sm text-muted">{a}</p></details>)}</section>
      <div className="mx-auto max-w-6xl px-4 pt-24"><Cta /></div>
    </main>
  );
}
