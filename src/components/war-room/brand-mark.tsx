export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" className="fill-sidebar-accent" />
      <path
        d="M32 9 52 20.5v23L32 55 12 43.5v-23z"
        fill="none"
        strokeWidth="4"
        strokeLinejoin="round"
        className="stroke-primary"
      />
      <circle cx="32" cy="32" r="6" className="fill-gold" />
      <path d="M32 16v8M32 40v8M16 32h8M40 32h8" strokeWidth="3" strokeLinecap="round" className="stroke-gold" />
    </svg>
  );
}
