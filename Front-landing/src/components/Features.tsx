import { Check } from "lucide-react";
import { SCREENSHOTS } from "../content/links";
import { useI18n } from "../i18n";
import { ConsoleFrame } from "./ConsoleFrame";
import { ICON_STROKE, ICONS } from "./icons";
import { Reveal } from "./Reveal";

function MiniVisual({ id }: { id: string }) {
  if (id === "builder") {
    return (
      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-5" aria-hidden="true">
        {["Landing", "Captura de leads", "Gracias"].map((label, index) => (
          <span
            key={label}
            className={`inline-flex h-8 items-center rounded-control border px-3 font-mono text-[11px] leading-none ${
              index === 0
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-elevated text-muted"
            }`}
          >
            {label}
          </span>
        ))}
      </div>
    );
  }
  if (id === "domains") {
    return (
      <div className="mt-6 space-y-2.5 border-t border-border pt-5 font-mono text-[11px] leading-none" aria-hidden="true">
        <div className="flex items-center justify-between gap-3">
          <span className="truncate text-text">matcha.levertools-sand.website</span>
          <span className="shrink-0 rounded-[4px] border border-mint/30 bg-mint/10 px-2 py-1 uppercase tracking-[0.08em] text-mint">
            Activo
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="truncate text-muted">www.tu-marca.com</span>
          <span className="shrink-0 rounded-[4px] border border-border bg-elevated px-2 py-1 uppercase tracking-[0.08em] text-subtle">
            HTTPS
          </span>
        </div>
      </div>
    );
  }
  if (id === "adcombo") {
    return (
      <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-5 font-mono text-[11px] leading-none" aria-hidden="true">
        <span className="flex items-center gap-2 text-text">
          <Check className="h-3.5 w-3.5 text-mint" strokeWidth={2.4} />
          Pedido #4821 creado
        </span>
        <span className="rounded-[4px] border border-amber/30 bg-amber/10 px-2 py-1 uppercase tracking-[0.08em] text-amber">
          hold
        </span>
      </div>
    );
  }
  if (id === "meta") {
    return (
      <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-5" aria-hidden="true">
        {["PageView", "Lead", "Purchase"].map((event) => (
          <span
            key={event}
            className="inline-flex h-7 items-center rounded-[4px] border border-border bg-elevated px-2.5 font-mono text-[11px] leading-none text-muted"
          >
            {event}
          </span>
        ))}
      </div>
    );
  }
  return null;
}

export function Features() {
  const { t } = useI18n();
  const { features } = t;
  const builderImg = SCREENSHOTS.builder;
  const dashboardImg = SCREENSHOTS.dashboard;

  return (
    <section id="funciones" className="lt-section">
      <div className="lt-container">
        <Reveal className="grid items-end gap-8 lg:grid-cols-[1.15fr_1fr]">
          <h2 className="lt-heading-lg max-w-[17ch]">{features.title}</h2>
          <p className="max-w-[46ch] text-base leading-relaxed text-muted md:text-lg lg:justify-self-end">
            {features.subtitle}
          </p>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          {features.items.map((item, index) => {
            const Icon = ICONS[item.icon];
            const spanClass =
              item.size === "large"
                ? "lg:col-span-7"
                : item.size === "wide"
                  ? "lg:col-span-12"
                  : item.id === "builder"
                    ? "lg:col-span-5"
                    : "lg:col-span-4";

            if (item.size === "wide") {
              return (
                <Reveal key={item.id} className={`${spanClass} lg:col-span-12`} delay={index * 60}>
                  <article className="grid items-center gap-8 overflow-hidden rounded-card border border-border bg-surface p-6 transition-colors duration-200 hover:border-primary/40 md:grid-cols-[1fr_1.05fr] md:p-8">
                    <div>
                      <span className="flex h-9 w-9 items-center justify-center rounded-control border border-border bg-elevated text-primary">
                        <Icon className="h-[17px] w-[17px]" strokeWidth={ICON_STROKE} aria-hidden="true" />
                      </span>
                      <h3 className="mt-5 font-display text-2xl font-bold leading-none tracking-[-0.025em] md:text-[28px]">
                        {item.title}
                      </h3>
                      <p className="mt-3 max-w-[54ch] text-sm leading-relaxed text-muted md:text-[15px]">
                        {item.text}
                      </p>
                    </div>
                    <ConsoleFrame
                      url="app.levertools.com/dashboard"
                      badge={t.hero.frame.badge}
                      className="min-w-0"
                    >
                      <img
                        src={dashboardImg.src}
                        width={dashboardImg.width}
                        height={dashboardImg.height}
                        alt={item.imageAlt ?? item.title}
                        loading="lazy"
                        decoding="async"
                        className="h-[220px] w-full object-cover object-left-top md:h-[280px]"
                      />
                    </ConsoleFrame>
                  </article>
                </Reveal>
              );
            }

            if (item.size === "large") {
              return (
                <Reveal key={item.id} className={spanClass} delay={index * 60}>
                  <article className="flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface p-6 transition-colors duration-200 hover:border-primary/40 md:p-8">
                    <span className="flex h-9 w-9 items-center justify-center rounded-control border border-border bg-elevated text-primary">
                      <Icon className="h-[17px] w-[17px]" strokeWidth={ICON_STROKE} aria-hidden="true" />
                    </span>
                    <h3 className="mt-5 font-display text-[28px] font-bold leading-none tracking-[-0.025em] md:text-3xl">
                      {item.title}
                    </h3>
                    <p className="mt-3 max-w-[52ch] text-sm leading-relaxed text-muted md:text-[15px]">
                      {item.text}
                    </p>
                    <div className="mt-7 flex-1">
                      <ConsoleFrame
                        url="app.levertools.com/funnels/…/builder"
                        badge={t.hero.frame.badge}
                      >
                        <img
                          src={builderImg.src}
                          width={builderImg.width}
                          height={builderImg.height}
                          alt={item.imageAlt ?? item.title}
                          loading="lazy"
                          decoding="async"
                          className="h-[230px] w-full object-cover object-left-top md:h-[290px]"
                        />
                      </ConsoleFrame>
                    </div>
                  </article>
                </Reveal>
              );
            }

            return (
              <Reveal key={item.id} className={spanClass} delay={index * 60}>
                <article className="flex h-full flex-col rounded-card border border-border bg-surface p-6 transition-colors duration-200 hover:border-primary/40 md:p-7">
                  <span className="flex h-9 w-9 items-center justify-center rounded-control border border-border bg-elevated text-primary">
                    <Icon className="h-[17px] w-[17px]" strokeWidth={ICON_STROKE} aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-display text-2xl font-bold leading-none tracking-[-0.025em]">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{item.text}</p>
                  {item.points?.length ? (
                    <ul className="mt-5 space-y-2.5">
                      {item.points.map((point) => (
                        <li key={point} className="flex items-center gap-2.5 text-sm font-medium text-text">
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2.6} aria-hidden="true" />
                          {point}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="mt-auto">
                    <MiniVisual id={item.id} />
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
