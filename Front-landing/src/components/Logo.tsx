interface LogoProps {
  label: string;
  href?: string;
  compact?: boolean;
}

export function Logo({ label, href = "#top", compact = false }: LogoProps) {
  return (
    <a
      href={href}
      aria-label={label}
      className="inline-flex items-center gap-3 rounded-control text-text no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
    >
      <span
        aria-hidden="true"
        className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-primary font-display text-[22px] font-extrabold leading-none text-on-primary"
      >
        L
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[22px] font-bold tracking-[-0.03em]">Levertools</span>
          <span className="mt-0.5 hidden font-mono text-[10px] uppercase tracking-[0.12em] text-subtle sm:block">
            Consola de funnels
          </span>
        </span>
      ) : null}
    </a>
  );
}
