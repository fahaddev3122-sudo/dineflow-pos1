'use client';
import * as D from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  return (
    <D.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm" />
        <D.Content aria-describedby={undefined} className={cn('rise fixed inset-x-3 top-[4vh] z-50 mx-auto max-h-[92vh] overflow-y-auto rounded-3xl border bg-card p-6 shadow-2xl', wide ? 'max-w-3xl' : 'max-w-lg')}>
          <div className="mb-4 flex items-center justify-between gap-4">
            <D.Title className="font-display text-lg font-bold">{title}</D.Title>
            <D.Close aria-label="Close" className="rounded-lg p-1.5 hover:bg-soft cursor-pointer"><X className="size-5" /></D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
