import { Zap } from "lucide-react";
import { useI18n } from "../i18n";
import { Reveal } from "./Reveal";

export function HowItWorks() {
  const { t } = useI18n();
  const { how } = t;

  return (
    <section id="como-funciona" className="lt-section border-y border-border bg-elevated">
      <div className="lt-container">
        <Reveal className="grid items-end gap-8 lg:grid-cols-[1.2fr_1fr]">
          <h2 className="lt-heading-lg max-w-[14ch]">{how.title}</h2>
          <p className="max-w-[42ch] text-base leading-relaxed text-muted md:text-lg lg:justify-self-end">
            {how.subtitle}
          </p>
        </Reveal>

        <ol className="mt-14 grid gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-4">
          {how.steps.map((step, index) => (
            <li key={step.title}>
              <Reveal delay={index * 90}>
                <div className="relative border-t border-border pt-8">
                  <span
                    aria-hidden="true"
                    className="absolute -top-[5px] left-0 h-[9px] w-[9px] bg-primary"
                  />
                  <span className="lt-mono text-primary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-4 font-display text-2xl font-bold leading-none tracking-[-0.025em]">
                    {step.title}
                  </h3>
                  <p className="mt-3 max-w-[36ch] text-sm leading-relaxed text-muted">{step.text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>

        <Reveal className="mt-10">
          <p className="flex items-center gap-2 text-xs font-medium text-subtle">
            <Zap className="h-3.5 w-3.5 text-primary" strokeWidth={2} aria-hidden="true" />
            {how.footnote}
          </p>
        </Reveal>
      </div>
    </section>
  );
}
