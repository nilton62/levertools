import { Check } from "lucide-react";
import type { ReactNode } from "react";

interface ConsoleFrameProps {
  url: string;
  badge?: string;
  children: ReactNode;
  className?: string;
  /** Muestra las marcas de esquina doradas (detalle del lienzo del builder). */
  corners?: boolean;
  barClassName?: string;
}

export function ConsoleFrame({
  url,
  badge,
  children,
  className = "",
  corners = false,
  barClassName = "",
}: ConsoleFrameProps) {
  return (
    <div className={`relative ${className}`}>
      {corners ? (
        <>
          <span aria-hidden="true" className="absolute -left-1 -top-1 z-10 h-3 w-3 border-l-2 border-t-2 border-primary" />
          <span aria-hidden="true" className="absolute -right-1 -top-1 z-10 h-3 w-3 border-r-2 border-t-2 border-primary" />
          <span aria-hidden="true" className="absolute -bottom-1 -left-1 z-10 h-3 w-3 border-b-2 border-l-2 border-primary" />
          <span aria-hidden="true" className="absolute -bottom-1 -right-1 z-10 h-3 w-3 border-b-2 border-r-2 border-primary" />
        </>
      ) : null}
      <div className="lt-console">
        <div className={`lt-console-bar ${barClassName}`}>
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="lt-console-dot" />
            <span className="lt-console-dot" />
            <span className="lt-console-dot" />
          </span>
          <span
            className="min-w-0 flex-1 truncate rounded-[4px] border border-border bg-elevated px-2.5 py-1 font-mono text-[11px] leading-none text-subtle"
            title={url}
          >
            {url}
          </span>
          {badge ? (
            <span className="hidden items-center gap-1.5 rounded-[4px] border border-mint/30 bg-mint/10 px-2 py-1 font-mono text-[10px] uppercase leading-none tracking-[0.08em] text-mint sm:inline-flex">
              <Check className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
              {badge}
            </span>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}
