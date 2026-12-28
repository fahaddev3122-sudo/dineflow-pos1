import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/layout/brand';
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-[#123C32] p-12 text-white lg:flex">
        <Link href="/"><Logo light /></Link>
        <div><p className="font-display text-4xl font-extrabold leading-tight">One Platform.<br /><span className="text-gold">Every Business.</span></p><p className="mt-4 max-w-md text-white/70">Billing that keeps running when the internet does not.</p></div>
        <p className="text-sm text-white/50">© DineFlow POS</p>
      </aside>
      <main className="flex flex-col items-center justify-center gap-8 p-6"><Link href="/" className="lg:hidden"><Logo /></Link>{children}</main>
    </div>
  );
}
