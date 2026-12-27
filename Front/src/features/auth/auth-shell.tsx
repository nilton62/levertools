import type { ReactNode } from "react";
import { Link } from "react-router-dom";

const pillars = [
  {
    title: "IA con diseño libre",
    text: "Cada landing se genera desde cero en HTML, CSS y JS, con iconos propios.",
  },
  {
    title: "Adcombo y Meta Pixel",
    text: "Oferta, formulario y píxel conectados desde el primer paso del funnel.",
  },
  {
    title: "Edición total",
    text: "Texto, imágenes, videos, enlaces, formularios, estilos y paleta global.",
  },
];

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-elevated lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-12 xl:px-16 xl:py-14">
        <Link
          to="/"
          className="relative inline-flex w-fit items-center gap-3 rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-4 focus-visible:ring-offset-elevated"
        >
          <span className="grid h-10 w-10 place-items-center rounded-control bg-primary font-display text-[24px] leading-none text-on-primary">
            L
          </span>
          <span className="font-display text-[30px] leading-none text-text">Levertools</span>
        </Link>

        <div className="relative max-w-[38rem] py-10">
          <h2 className="font-display text-[clamp(3.25rem,5.4vw,5.25rem)] leading-[0.9] tracking-[-0.03em] text-text">
            Funnels que <span className="text-primary">convierten</span>, sin plantillas.
          </h2>
          <p className="mt-7 max-w-[48ch] text-base leading-relaxed text-muted">
            Describe tu oferta, elige la integración y deja que la IA componga cada página.
            Después ajusta cada palabra, imagen y color en el builder.
          </p>
        </div>

        <dl className="relative grid gap-6 border-t border-border pt-6 sm:grid-cols-3">
          {pillars.map((pillar) => (
            <div key={pillar.title}>
              <dt className="text-sm font-semibold leading-5 text-text">{pillar.title}</dt>
              <dd className="mt-1.5 text-xs leading-relaxed text-muted">{pillar.text}</dd>
            </div>
          ))}
        </dl>
      </aside>

      <div className="flex min-h-dvh flex-col px-5 py-7 sm:px-10 lg:px-14 lg:py-10 xl:px-20">
        <div className="lg:hidden">
          <Link
            to="/"
            className="inline-flex items-center gap-3 rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            <span className="grid h-10 w-10 place-items-center rounded-control bg-primary font-display text-[24px] leading-none text-on-primary">
              L
            </span>
            <span className="font-display text-[28px] leading-none text-text">Levertools</span>
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          <h1 className="font-display text-[2.75rem] leading-[0.95] tracking-[-0.03em] text-text">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer ? (
            <div className="mt-8 border-t border-border pt-5 text-sm text-muted">{footer}</div>
          ) : null}
        </div>

        <p className="mx-auto w-full max-w-[420px] font-mono text-xs leading-none text-subtle">
          Levertools · Consola de funnels
        </p>
      </div>
    </div>
  );
}
