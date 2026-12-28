export function Logo({ light }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-display text-lg font-extrabold">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#123C32" />
        <path d="M9 8h6a8 8 0 0 1 0 16H9z" fill="none" stroke="#C6A66B" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M9 16h9" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <span className={light ? 'text-white' : ''}>DineFlow<span className="text-gold"> POS</span></span>
    </span>
  );
}
