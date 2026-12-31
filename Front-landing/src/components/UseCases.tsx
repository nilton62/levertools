import { Check } from "lucide-react";
import { useI18n } from "../i18n";
import { Reveal } from "./Reveal";

export function UseCases() {
  const { t } = useI18n();
  const { useCases } = t;

  return (
    <section id="casos-de-uso" className="lt-section">
      <div className="lt-container">
        <Reveal className="grid items-end gap-8 lg:grid-cols-[1.2fr_1fr]">
          <h2 className="lt-heading-lg max-w-[15ch]">{useCases.title}</h2>
          <p className="max-w-[42ch] text-base leading-relaxed text-muted md:text-lg lg:justify-self-end">
            {useCases.subtitle}
          </p>
        </Reveal>

        <div className="mt-14 grid gap-x-8 gap-y-10 md:grid-cols-3">
          {useCases.items.map((item, index) => (
            <Reveal key={item.audience} delay={index * 80}>
              <article className="border-t border-border pt-6">
                <p className="lt-mono text-primary">{item.audience}</p>
                <h3 className="mt-4 font-display text-2xl font-bold leading-[1.05] tracking-[-0.025em] md:text-[28px]">
                  {item.title}
                </h3>
                <p className="mt-3 max-w-[38ch] text-sm leading-relaxed text-muted">{item.text}</p>
                <ul className="mt-5 space-y-2.5">
                  {item.points.map((point) => (
                    <li key={point} className="flex items-center gap-2.5 text-sm font-medium text-text">
                      <Check className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2.6} aria-hidden="true" />
                      {point}
                    </li>
                  ))}
                </ul>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
