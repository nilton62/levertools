import { ArrowRight, BadgeCheck, Check } from "lucide-react";
import { LINKS } from "../content/links";
import { useI18n } from "../i18n";
import { Reveal } from "./Reveal";

export function Pricing() {
  const { t } = useI18n();
  const { pricing } = t;

  return (
    <section id="precio" className="lt-section">
      <div className="lt-container">
        <Reveal>
          <div className="lt-panel grid overflow-hidden lg:grid-cols-[1fr_1.05fr]">
            <div className="flex flex-col p-7 md:p-10 lg:p-12">
              <span className="lt-chip w-fit text-primary">
                <BadgeCheck className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                {pricing.badge}
              </span>
              <h2 className="lt-heading-lg mt-6 max-w-[12ch]">{pricing.title}</h2>
              <p className="mt-8 font-display text-[clamp(3.5rem,7vw,5.5rem)] font-extrabold leading-[0.85] tracking-[-0.04em] text-primary">
                {pricing.price}
              </p>
              <p className="lt-mono mt-4 text-subtle">{pricing.priceNote}</p>
              <p className="mt-5 max-w-[44ch] text-sm leading-relaxed text-muted md:text-base">
                {pricing.text}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
                <a href={LINKS.register} className="btn btn-primary no-underline">
                  {pricing.cta}
                  <ArrowRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                </a>
                <a
                  href={LINKS.login}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 transition-colors hover:text-text hover:underline"
                >
                  {pricing.secondary}
                </a>
              </div>
            </div>

            <div className="border-t border-border bg-elevated p-7 md:p-10 lg:border-l lg:border-t-0 lg:p-12">
              <h3 className="lt-mono text-subtle">{pricing.includesTitle}</h3>
              <ul className="mt-6 space-y-4">
                {pricing.includes.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm leading-snug text-text md:text-[15px]">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-primary/15 text-primary">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
