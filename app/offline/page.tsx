import Link from 'next/link';
export default function Offline() {
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold">You are offline</h1>
        <p className="max-w-md text-muted">Billing keeps working on the POS screen. Reports, staff, inventory and administration need an internet connection.</p>
        <Link href="/pos" className="inline-block rounded-xl bg-brand px-5 py-3 font-semibold text-brand-fg">Open the POS</Link>
      </div>
    </main>
  );
}
