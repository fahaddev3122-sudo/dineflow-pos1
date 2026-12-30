import Link from 'next/link';

export function Logo({ light, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/" aria-label="DineFlow home" className="group inline-flex items-center gap-2.5">
      <span className="brand-mark relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-[15px] bg-gradient-to-br from-[#27745A] via-[#124735] to-[#08281F] shadow-[0_8px_22px_rgba(18,60,50,.26)] ring-1 ring-white/15">
        <svg viewBox="0 0 44 44" className="size-[34px]" aria-hidden="true">
          <path d="M12 8.5h9.5a13.5 13.5 0 1 1 0 27H12z" fill="none" stroke="url(#dfGold)" strokeWidth="3.1" strokeLinejoin="round" />
          <path d="M7 18.5h13M7 25.5h17" fill="none" stroke="#F7F4E9" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M27 12.5c4.2 2 6.6 5.2 7.4 9.5" fill="none" stroke="#F7F4E9" strokeWidth="1.7" strokeLinecap="round" opacity=".9" />
          <defs><linearGradient id="dfGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#F5DEA4"/><stop offset="1" stopColor="#C39A52"/></linearGradient></defs>
        </svg>
      </span>
      {!compact && <span className={`font-display text-[19px] font-extrabold tracking-[-.055em] ${light ? 'text-white' : 'text-fg'}`}>Dine<span className="text-gold">Flow</span><span className={`ml-1 text-[9px] font-extrabold tracking-[.18em] ${light ? 'text-white/55' : 'text-muted'}`}>POS</span></span>}
    </Link>
  );
}
