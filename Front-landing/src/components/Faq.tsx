import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useI18n } from "../i18n";
import { Reveal } from "./Reveal";

export function Faq() {
  const { t } = useI18n();
  const { faq } = t;
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="lt-section border-t border-border">
      <div className="lt-container">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <Reveal>
            <h2 className="lt-heading-lg max-w-[13ch]">{faq.title}</h2>
            <p className="mt-5 max-w-[34ch] text-base leading-relaxed text-muted md:text-lg">
              {faq.subtitle}
            </p>
          </Reveal>

          <Reveal delay={80}>
            <div className="border-t border-border">
              {faq.items.map((item, index) => {
                const open = openIndex === index;
                const panelId = `faq-panel-${index}`;
                const buttonId = `faq-button-${index}`;
                return (
                  <div key={item.q} className="border-b border-border">
                    <h3>
                      <button
                        id={buttonId}
                        type="button"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => setOpenIndex(open ? null : index)}
                        className="flex w-full cursor-pointer items-center justify-between gap-6 py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                      >
                        <span className="text-base font-bold leading-snug text-text md:text-[17px]">
                          {item.q}
                        </span>
                        <ChevronDown
                          aria-hidden="true"
                          strokeWidth={2}
                          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                            open ? "rotate-180 text-primary" : "text-subtle"
                          }`}
                        />
                      </button>
                    </h3>
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="max-w-[62ch] pb-5 pr-6 text-sm leading-relaxed text-muted">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
