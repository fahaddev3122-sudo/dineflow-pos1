import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/layout/theme';

export const metadata: Metadata = {
  title: { default: 'DineFlow POS — One Platform. Every Business.', template: '%s · DineFlow POS' },
  description: 'Offline-first point of sale for restaurants, cafes, bakeries, grocery and retail.',
  manifest: '/manifest.json',
  icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }], shortcut: '/favicon.svg', apple: '/icons/icon-192.png' },
};
export const viewport: Viewport = { themeColor: '#123C32', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" suppressHydrationWarning><body><Providers>{children}</Providers></body></html>;
}
