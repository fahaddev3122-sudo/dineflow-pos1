import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/layout/brand';
import { ThemeToggle } from '@/components/layout/theme';
import { Button } from '@/components/ui/button';

const LINKS = [['/features', 'Features'], ['/solutions', 'Solutions'], ['/pricing', 'Pricing'], ['/about', 'About'], ['/contact', 'Contact']];
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-[#E7ECE7]/80 bg-white/85 shadow-[0_4px_20px_rgba(20,53,42,.035)] backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-6 px-4 sm:px-8">
          <Link href="/"><Logo /></Link>
          <nav className="hidden gap-5 text-sm font-medium text-muted md:flex">{LINKS.map(([h, l]) => <Link key={h} href={h} className="hover:text-fg">{l}</Link>)}</nav>
          <div className="ml-auto flex items-center gap-2"><ThemeToggle /><Link href="/login" className="hidden text-sm font-semibold sm:block">Login</Link><Button asChild size="sm"><Link href="/register">Get Started</Link></Button></div>
        </div>
        <nav className="flex gap-5 overflow-x-auto px-4 pb-2 text-sm text-muted md:hidden">{LINKS.map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}<Link href="/login">Login</Link></nav>
      </header>
      {children}
      <footer className="mt-24 bg-[#0B2B22] text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-4">
          <div className="sm:col-span-2"><Logo light /><p className="mt-3 max-w-xs text-sm leading-6 text-white/60">A clearer way to manage orders, teams, inventory and business performance.</p><div className="mt-5 flex flex-col gap-2 text-xs text-white/65"><a href="tel:+923128548296" className="hover:text-white">+92 312 8548296</a><a href="mailto:fahaddev3122@gmail.com" className="hover:text-white">fahaddev3122@gmail.com</a><span>Karachi, Pakistan</span></div></div>
          <div className="flex flex-col gap-2 text-sm text-white/70"><b className="text-white">Product</b>{LINKS.slice(0, 3).map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}</div>
          <div className="flex flex-col gap-2 text-sm text-white/70"><b className="text-white">Company</b><Link href="/about">About</Link><Link href="/contact">Contact Sales</Link><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms and Conditions</Link></div>
        </div>
        <p className="border-t border-white/10 py-4 text-center text-xs text-white/50">© {new Date().getFullYear()} DineFlow POS</p>
      </footer>
    </div>
  );
}
