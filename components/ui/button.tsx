import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils/cn';

const styles = cva('inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all active:scale-[.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer', {
  variants: {
    variant: {
      primary: 'bg-brand text-brand-fg hover:brightness-110 shadow-sm',
      gold: 'bg-gold text-[#18211F] hover:brightness-105',
      outline: 'border bg-card hover:bg-soft',
      ghost: 'hover:bg-soft',
      danger: 'bg-[#B4332B] text-white hover:brightness-110',
    },
    size: { sm: 'h-8 px-3', md: 'h-10 px-4', lg: 'h-12 px-6 text-base', icon: 'size-10' },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});
export function Button({ className, variant, size, asChild, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof styles> & { asChild?: boolean }) {
  const C = asChild ? Slot : 'button';
  return <C className={cn(styles({ variant, size }), className)} {...(asChild ? {} : { type: 'button' })} {...p} />;
}
