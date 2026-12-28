'use client';
import { Button } from '@/components/ui/button';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="grid min-h-screen place-items-center p-6 text-center"><div className="space-y-3"><h1 className="text-2xl font-bold">Something went wrong</h1><p className="text-muted">Your saved sales are safe on this device.</p><Button onClick={reset}>Try again</Button></div></main>;
}
