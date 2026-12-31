import { Check, Minus } from "lucide-react";
import { useI18n } from "../i18n";
import { ICON_STROKE, ICONS } from "./icons";
import { Reveal } from "./Reveal";

export function Problem() {
  const { t } = useI18n();
  const { problem } = t;

  return (
    <section id="problema" className="lt-section">
      <div className="lt-container">
        <Reveal className="grid items-end gap-8 lg:grid-cols-[1.15fr_1fr]">
          <h2 className="lt-heading-lg max-w-[16ch]">{problem.title}</h2>
          <p className="max-w-[46ch] text-base leading-relaxed text-muted md:text-lg lg:justify-self-end">
            {problem.lead}
          </p>
        </Reveal>

        <div className="mt-14 grid gap-x-8 gap-y-10 md:grid-cols-3">
          {problem.items.map((item, index) => {
            const Icon = ICONS[item.icon];
            return (
              <Reveal key={item.title} delay={index * 80}>
                <article className="border-t border-border pt-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-control border border-border bg-surface text-primary">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={ICON_STROKE} aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-display text-xl font-bold leading-[1.1] tracking-[-0.02em]">
                    {item.title}
                  </h3>
                  <p className="mt-2 max-w-[38ch] text-sm leading-relaxed text-muted">{item.text}</p>
                </article>
              </Reveal>
            );
          })}
        </div>

        <Reveal className="mt-14">
          <div className="lt-panel grid overflow-hidden md:grid-cols-2">
            <div className="p-6 md:p-8">
              <p className="lt-mono flex items-center gap-2 text-subtle">
                <span className="flex h-5 w-5 items-center justify-center rounded-[4px] border border-border bg-elevated">
                  <Minus className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
                </span>
                {problem.compare.beforeLabel}
              </p>
              <ul className="mt-5 space-y-3">
                {problem.compare.before.map((line) => (
                  <li key={line} className="flex gap-3 text-sm leading-snug text-muted">
                    <Minus className="mt-0.5 h-4 w-4 shrink-0 text-subtle" strokeWidth={2} aria-hidden="true" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
            <div className="border-t border-border bg-elevated p-6 md:border-l md:border-t-0 md:p-8">
              <p className="lt-mono flex items-center gap-2 text-primary">
                <span className="flex h-5 w-5 items-center justify-center rounded-[4px] bg-primary text-on-primary">
                  <Check className="h-3 w-3" strokeWidth={2.8} aria-hidden="true" />
                </span>
                {problem.compare.afterLabel}
              </p>
              <ul className="mt-5 space-y-3">
                {problem.compare.after.map((line) => (
                  <li key={line} className="flex gap-3 text-sm leading-snug text-text">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.4} aria-hidden="true" />
                    {line}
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
