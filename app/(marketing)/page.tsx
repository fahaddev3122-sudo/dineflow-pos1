import { ArrowRight, BarChart3, Boxes, ChefHat, CloudOff, ShieldCheck, Smartphone, Zap, WifiOff, CheckCircle2, CircleDollarSign, Clock3 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Cta, FeatureGrid } from '@/components/layout/marketing';
import { PricingCards } from '@/components/layout/pricing';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/misc';

const FAQ = [
  ['Does billing work without internet?', 'Yes. Once the device has loaded the app and menu, sales can be saved locally and synced when the connection returns.'],
  ['Can I manage more than one branch?', 'DineFlow includes branch-aware workflows for stock, tables, staff permissions and reporting.'],
  ['Which printers can I use?', 'Compatible 58 mm and 80 mm thermal printers can be used through your device browser and operating system.'],
  ['Can I use it for retail?', 'The platform includes product, barcode, stock and sales workflows that can support retail businesses too.'],
];
export default function Home() {
  return <main className="overflow-hidden">
    <section className="hero-wrap relative isolate">
      <div className="hero-grid pointer-events-none absolute inset-0 -z-10" />
      <div className="hero-orb hero-orb-one"/><div className="hero-orb hero-orb-two"/>
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-16 sm:px-8 sm:pt-24 lg:grid-cols-[1.03fr_.97fr] lg:pb-24 lg:pt-28">
        <div className="relative z-10 max-w-2xl">
          <div className="hero-enter inline-flex items-center gap-2 rounded-full border border-[#C6A66B]/30 bg-white/75 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[.16em] text-[#315A4B] shadow-sm backdrop-blur"><span className="live-dot"/> The smarter way to run your business</div>
          <h1 className="hero-enter delay-1 mt-7 font-display text-[clamp(3.2rem,7vw,5.8rem)] font-extrabold leading-[.98] tracking-[-.075em] text-[#102E26]">Your business.<br/><span className="hero-gradient-text">In perfect flow.</span></h1>
          <p className="hero-enter delay-2 mt-7 max-w-xl text-base leading-8 text-[#66746D] sm:text-lg">A powerful point-of-sale platform for restaurants, cafés and retail. Take orders, manage your team, track inventory and understand every sale — all from one place.</p>
          <div className="hero-enter delay-3 mt-9 flex flex-wrap gap-3"><Button asChild size="lg" className="h-12 rounded-xl px-6 shadow-[0_10px_24px_rgba(18,60,50,.2)]"><Link href="/register">Get started <ArrowRight className="ml-2 size-4"/></Link></Button><Button asChild size="lg" variant="outline" className="h-12 rounded-xl border-[#D8DFD9] bg-white/70 px-6"><Link href="/features">Explore platform</Link></Button></div>
          <div className="hero-enter delay-3 mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-semibold text-[#64736C]"><span className="inline-flex items-center gap-2"><CheckCircle2 className="size-4 text-[#28765C]"/> Easy to use</span><span className="inline-flex items-center gap-2"><WifiOff className="size-4 text-[#28765C]"/> Offline-ready workflows</span><span className="inline-flex items-center gap-2"><ShieldCheck className="size-4 text-[#28765C]"/> Business data separation</span></div>
        </div>
        <div className="hero-enter delay-2 relative mx-auto w-full max-w-[650px] lg:mr-0">
          <div className="preview-glow"/>
          <div className="preview-frame relative rounded-[28px] border border-white/80 bg-white/70 p-2 shadow-[0_32px_90px_rgba(20,53,42,.18)] backdrop-blur-xl sm:p-3">
            <div className="flex items-center gap-2 border-b border-[#E9EEE9] px-3 pb-3 pt-1"><div className="flex gap-1.5"><i className="size-2.5 rounded-full bg-[#E9A59A]"/><i className="size-2.5 rounded-full bg-[#E9D18B]"/><i className="size-2.5 rounded-full bg-[#8BC6A7]"/></div><span className="ml-2 text-[10px] font-semibold tracking-wide text-[#87938C]">DINEFLOW / BUSINESS OVERVIEW</span><span className="ml-auto rounded-full bg-[#EAF5EE] px-2.5 py-1 text-[9px] font-bold text-[#28765C]">● LIVE</span></div>
            <Image src="/images/dashboard.png" alt="DineFlow point of sale dashboard preview" width={1440} height={900} priority className="mt-2 w-full rounded-2xl border border-[#E7ECE7] object-cover"/>
            <div className="absolute -bottom-5 -left-4 hidden items-center gap-3 rounded-2xl border border-white bg-white px-4 py-3 shadow-xl sm:flex"><span className="grid size-9 place-items-center rounded-xl bg-[#E9F4ED] text-[#24654E]"><Zap className="size-5"/></span><span><b className="block text-xs text-[#19392D]">Always in sync</b><small className="text-[10px] text-[#7A8981]">Your workflow, uninterrupted</small></span></div>
            <div className="absolute -right-4 top-20 hidden rounded-2xl border border-white bg-white px-4 py-3 shadow-xl sm:block"><span className="flex items-center gap-2 text-xs font-bold text-[#1A4636]"><span className="live-dot"/> Simple. Clear. Connected.</span></div>
          </div>
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8"><div className="trust-strip grid grid-cols-2 gap-4 rounded-3xl border border-[#E7ECE7] bg-white/75 p-5 shadow-sm sm:grid-cols-4 sm:p-7"><div><p className="text-xs font-semibold text-[#829087]">BUILT FOR</p><p className="mt-1 font-display text-lg font-extrabold text-[#173D30]">Restaurants</p></div><div><p className="text-xs font-semibold text-[#829087]">PERFECT FOR</p><p className="mt-1 font-display text-lg font-extrabold text-[#173D30]">Cafés & bakeries</p></div><div><p className="text-xs font-semibold text-[#829087]">READY FOR</p><p className="mt-1 font-display text-lg font-extrabold text-[#173D30]">Retail & grocery</p></div><div><p className="text-xs font-semibold text-[#829087]">DESIGNED AROUND</p><p className="mt-1 font-display text-lg font-extrabold text-[#173D30]">Your daily flow</p></div></div></section>

    <section className="mx-auto max-w-7xl space-y-8 px-5 py-20 sm:px-8 lg:py-28"><div className="max-w-2xl"><p className="section-kicker">ONE PLATFORM. TOTAL CONTROL.</p><h2 className="section-title">Every moving part,<br/><span>working together.</span></h2><p className="mt-5 max-w-xl leading-7 text-muted">From the first order to the end-of-day report, DineFlow brings your operations into one clear, connected workspace.</p></div><FeatureGrid/></section>

    <section className="relative overflow-hidden bg-[#0D2C23] py-20 text-white lg:py-28"><div className="dark-section-orb"/><div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2"><div><p className="section-kicker text-[#D5B979]">BUILT FOR REAL-WORLD SERVICE</p><h2 className="mt-4 font-display text-4xl font-extrabold leading-tight tracking-[-.05em] sm:text-5xl">Keep serving.<br/><span className="text-[#D9BC7E]">Even when Wi-Fi doesn’t.</span></h2><p className="mt-5 max-w-lg leading-7 text-white/65">Your counter should never stop moving because the connection does. DineFlow supports local-first sales workflows and syncs queued activity when you’re back online.</p><div className="mt-8 grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-white/10 bg-white/5 p-4"><CloudOff className="size-6 text-[#D9BC7E]"/><b className="mt-3 block">Keep the queue moving</b><p className="mt-1 text-sm text-white/55">Continue supported billing workflows offline.</p></div><div className="rounded-2xl border border-white/10 bg-white/5 p-4"><RefreshIcon/><b className="mt-3 block">Sync when connected</b><p className="mt-1 text-sm text-white/55">Send saved activity when internet returns.</p></div></div></div><div className="relative"><div className="absolute -inset-5 rounded-[32px] bg-[#D5B979]/10 blur-3xl"/><Image src="/images/pos.png" alt="DineFlow POS terminal interface" width={1440} height={900} className="relative rounded-3xl border border-white/15 shadow-2xl"/></div></div></section>

    <section className="mx-auto max-w-7xl space-y-8 px-5 py-20 sm:px-8 lg:py-28"><div className="flex flex-wrap items-end justify-between gap-5"><div><p className="section-kicker">A CLEARER VIEW OF YOUR BUSINESS</p><h2 className="section-title">Know what’s happening.<br/><span>As it happens.</span></h2></div><Link href="/features" className="inline-flex items-center gap-2 text-sm font-bold text-[#245A45]">Explore all features <ArrowRight className="size-4"/></Link></div><div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]"><div className="showcase-card"><Image src="/images/dashboard.png" alt="DineFlow analytics dashboard" width={1440} height={900} className="w-full rounded-2xl"/><div className="mt-5 flex items-center gap-3"><span className="showcase-icon"><BarChart3/></span><div><b className="block">Your business at a glance</b><p className="text-sm text-muted">Sales, performance and useful reports.</p></div></div></div><div className="grid gap-5"><div className="showcase-card"><Image src="/images/kitchen.png" alt="DineFlow kitchen display" width={1440} height={900} className="w-full rounded-2xl"/><div className="mt-4 flex items-center gap-3"><span className="showcase-icon"><ChefHat/></span><div><b className="block">A calmer kitchen</b><p className="text-sm text-muted">Clear order visibility for the team.</p></div></div></div><div className="rounded-3xl bg-[#F0F5F0] p-6"><div className="flex items-center gap-3"><span className="showcase-icon"><Boxes/></span><div><b className="block text-[#173D30]">Stock with a plan</b><p className="text-sm text-[#748078]">Keep products and inventory in view.</p></div></div></div></div></div></section>

    <section className="bg-[#F1F5F1] py-20 lg:py-24"><div className="mx-auto max-w-7xl space-y-8 px-5 sm:px-8"><div className="max-w-2xl"><p className="section-kicker">SIMPLE, TRANSPARENT OPTIONS</p><h2 className="section-title">The right plan for<br/><span>your next chapter.</span></h2></div><PricingCards/></div></section>

    <section className="mx-auto max-w-5xl space-y-6 px-5 py-20 sm:px-8"><div className="text-center"><p className="section-kicker">GOOD TO KNOW</p><h2 className="section-title">A few quick answers.</h2></div><div className="grid gap-3">{FAQ.map(([q,a])=><details key={q} className="faq-row group"><summary>{q}<span>+</span></summary><p>{a}</p></details>)}</div></section>
    <div className="mx-auto max-w-7xl px-5 pb-20 sm:px-8"><Cta/></div>
  </main>;
}
function RefreshIcon(){return <Clock3 className="size-6 text-[#D9BC7E]"/>}
