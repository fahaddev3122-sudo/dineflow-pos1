'use client';
import { Moon, Sun } from 'lucide-react';
import { ThemeProvider, useTheme } from 'next-themes';
import { useEffect, type ReactNode } from 'react';
import { Toaster } from 'sonner';

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`).then(async () => {
      const reg = await navigator.serviceWorker.ready;
      // hand the worker everything this page already downloaded before it took control
      const urls = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.includes('/_next/static/'));
      reg.active?.postMessage({ type: 'cache', urls });
    }).catch(() => {});
  }, []);
  return <ThemeProvider attribute="class" defaultTheme="light" enableSystem>{children}<Toaster richColors position="top-center" /></ThemeProvider>;
}
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button aria-label="Toggle dark mode" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')} className="rounded-xl p-2 hover:bg-soft cursor-pointer">
      <Sun className="hidden size-5 dark:block" /><Moon className="size-5 dark:hidden" />
    </button>
  );
}
